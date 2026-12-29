import Stripe from "stripe";
import { env } from "../env";
import { CURRENCY, firstRecurringDate } from "../format";
import { Permanent, getSecret, type Secrets } from "../integrations";
import { admin, must, type Row } from "../supabase/admin";

// Tests point this at stripe-mock.
const TEST_API: Stripe.StripeConfig = process.env.STRIPE_TEST_API ? { host: "127.0.0.1", port: process.env.STRIPE_TEST_API, protocol: "http" } : {};

export function stripeFor(secret: Secrets["stripe"]): Stripe {
  const opts = TEST_API;
  if (secret.account) {
    if (!env.stripeConnect) throw new Permanent("Stripe Connect isn't configured on this server.");
    return new Stripe(env.stripeConnect.key, { ...opts, stripeAccount: secret.account });
  }
  if (!secret.apiKey) throw new Permanent("The Stripe API key is missing.");
  return new Stripe(secret.apiKey, opts);
}

export async function agencyStripe(agencyId: string) {
  const s = await getSecret(agencyId, "stripe");
  return s ? stripeFor(s) : null;
}

async function ensureCustomer(stripe: Stripe, client: Row<"clients">) {
  const details = { name: client.legal_name || client.name, email: client.billing_email || client.email || undefined, metadata: { client_id: client.id } };
  if (client.stripe_customer_id) {
    await stripe.customers.update(client.stripe_customer_id, details);
    return client.stripe_customer_id;
  }
  const c = await stripe.customers.create(details, { idempotencyKey: `customer_${client.id}` });
  must(await admin().from("clients").update({ stripe_customer_id: c.id }).eq("id", client.id).select("id"));
  return c.id;
}

/** Creates, finalizes and sends one invoice. Safe to call again after a failure at any step. */
export async function sendInvoice(stripe: Stripe, inv: Row<"invoices">, client: Row<"clients">, termsDays: number) {
  const customer = await ensureCustomer(stripe, client);
  let id = inv.stripe_invoice_id;
  if (!id) {
    const draft = await stripe.invoices.create({
      customer, collection_method: "send_invoice", days_until_due: termsDays, auto_advance: false, currency: CURRENCY.toLowerCase(), metadata: { invoice_id: inv.id },
    }, { idempotencyKey: `invoice_${inv.id}` });
    id = draft.id!;
    must(await admin().from("invoices").update({ stripe_invoice_id: id }).eq("id", inv.id).select("id"));
  }
  let live = await stripe.invoices.retrieve(id);
  if (live.status === "draft") {
    if (!live.lines.data.length)
      await stripe.invoiceItems.create({ customer, invoice: id, amount: inv.amount_cents, currency: CURRENCY.toLowerCase(), description: inv.name }, { idempotencyKey: `line_${inv.id}` });
    live = await stripe.invoices.finalizeInvoice(id, {}, { idempotencyKey: `finalize_${inv.id}` });
  }
  if (live.status === "open") live = await stripe.invoices.sendInvoice(id, {}, { idempotencyKey: `send_${inv.id}` });
  return live;
}

/** Monthly invoices start after the first payment and are emailed by Stripe. */
export async function startMonthlyBilling(stripe: Stripe, client: Row<"clients">, paidAt: Date, termsDays: number, key: string) {
  if (!client.monthly_retainer_cents) throw new Permanent("The client has no monthly retainer.");
  const start = firstRecurringDate(paidAt, client.billing_day);
  const product = await stripe.products.create({ name: `Monthly retainer · ${client.name}` }, { idempotencyKey: `product_${key}` });
  const schedule = await stripe.subscriptionSchedules.create({
    customer: await ensureCustomer(stripe, client),
    start_date: Math.floor(start.getTime() / 1000), end_behavior: "release", metadata: { client_id: client.id },
    default_settings: { collection_method: "send_invoice", invoice_settings: { days_until_due: termsDays } },
    phases: [{
      items: [{ quantity: 1, price_data: { currency: CURRENCY.toLowerCase(), product: product.id, unit_amount: client.monthly_retainer_cents, recurring: { interval: "month" } } }],
      duration: { interval: "month", interval_count: 1 },
    }],
  }, { idempotencyKey: `schedule_${key}` });
  return { id: schedule.id, start };
}

export async function stopMonthlyBilling(stripe: Stripe, scheduleId: string) {
  const sch = await stripe.subscriptionSchedules.retrieve(scheduleId);
  if (sch.status === "not_started" || sch.status === "active") await stripe.subscriptionSchedules.cancel(scheduleId);
  else if (sch.released_subscription) {
    const sub = await stripe.subscriptions.retrieve(sch.released_subscription);
    if (sub.status !== "canceled") await stripe.subscriptions.cancel(sub.id);
  }
}

/** Applies a verified Stripe webhook event to our invoices. */
export async function applyStripeEvent(agencyId: string, event: Stripe.Event) {
  if (!["invoice.finalized", "invoice.sent", "invoice.paid", "invoice.voided", "invoice.overdue", "invoice.marked_uncollectible"].includes(event.type)) return "ignored";
  const inv = event.data.object as Stripe.Invoice;
  const db = admin();
  const find = async () => (await db.from("invoices").select("*").eq("agency_id", agencyId).eq("stripe_invoice_id", inv.id!).maybeSingle()).data;
  let row = await find();

  if (!row) {
    const customer = typeof inv.customer === "string" ? inv.customer : inv.customer?.id;
    if (inv.parent?.type !== "subscription_details" || !customer || !inv.amount_due) return "ignored";
    const { data: client } = await db.from("clients").select("id,name,legal_name").eq("agency_id", agencyId).eq("stripe_customer_id", customer).maybeSingle();
    if (!client) return "ignored";
    await db.from("invoices").upsert({
      agency_id: agencyId, client_id: client.id, kind: "recurring", status: "Sent", provider: "stripe", stripe_invoice_id: inv.id,
      name: `${inv.number ?? "Invoice"} · ${client.legal_name || client.name}`, amount_cents: inv.amount_due, email: inv.customer_email,
      due_on: inv.due_date ? new Date(inv.due_date * 1000).toISOString().slice(0, 10) : null, hosted_url: inv.hosted_invoice_url, pdf_url: inv.invoice_pdf,
    }, { onConflict: "agency_id,stripe_invoice_id", ignoreDuplicates: true });
    row = await find();
    if (!row) throw new Error("The recurring invoice could not be saved.");
  }

  const set = (status: string, from: string[], extra = {}) =>
    db.from("invoices").update({ status, ...extra }).eq("id", row!.id).in("status", from).then((r) => { if (r.error) throw new Error(r.error.message); });
  if (event.type === "invoice.paid")
    await set("Paid", ["Preparing", "Sent", "Overdue", "Void"], { paid_at: new Date((inv.status_transitions?.paid_at ?? event.created) * 1000).toISOString(), hosted_url: inv.hosted_invoice_url, pdf_url: inv.invoice_pdf });
  else if (event.type === "invoice.voided" || event.type === "invoice.marked_uncollectible") await set("Void", ["Preparing", "Sent", "Overdue"]);
  else if (event.type === "invoice.overdue") await set("Overdue", ["Sent"]);
  return "applied";
}

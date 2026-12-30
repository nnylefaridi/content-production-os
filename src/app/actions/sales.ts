"use server";

import { revalidatePath } from "next/cache";
import { kick } from "@/lib/automation/kick";
import { payPlan } from "@/lib/billing";
import { contractText, type Terms } from "@/lib/contract-text";
import { entity, parseField } from "@/lib/entities";
import { env } from "@/lib/env";

import { getSecret } from "@/lib/integrations";
import { agencyStripe } from "@/lib/providers/stripe";
import { assertMember } from "@/lib/session";
import { admin, must } from "@/lib/supabase/admin";
import type { Result } from "./records";

const fail = (e: unknown): { ok: false; error: string } => ({ ok: false, error: e instanceof Error ? e.message : "Something went wrong." });
const done = async (): Promise<Result> => { await kick(); revalidatePath("/", "layout"); return { ok: true }; };
const agencyClient = async (agencyId: string, id: string) => must(await admin().from("clients").select("*").eq("agency_id", agencyId).eq("id", id).single());

export type ContractForm = Record<"client" | "new_name" | "contact_name" | "email" | "package_id" | "monthly_retainer_cents" | "posts_per_month" | "max_revisions" | "platforms_count" | "legal_name" | "billing_email" | "country" | "start_date" | "billing_day" | "extra", string>;

/** Everything comes from one pop-up. Saves it on the client, freezes the terms and the text on a contract, and lets the automation send it. Returns the contract. */
export async function sendContract(form: ContractForm): Promise<Result<string>> {
  try {
    const m = await assertMember("admin"), db = admin();
    for (const [p, say] of [["documenso", "Connect Documenso in Settings first. It handles the signature."], ["stripe", "Connect Stripe in Settings first. The first invoice goes out as soon as the contract is signed."]] as const)
      if (!env.sandbox && !(await getSecret(m.agencyId, p))) throw new Error(say);
    const read = <T,>(k: string, required = true) => { const field = entity("clients").fields.find((f) => f.key === k)!; return parseField({ ...field, required, ...(k === "monthly_retainer_cents" ? { min: 1 } : {}) }, form[k as keyof ContractForm]) as T; };
    const email = read<string>("email");
    const patch = { email, contact_name: read<string | null>("contact_name", false), package_id: read<string | null>("package_id", false), monthly_retainer_cents: read<number>("monthly_retainer_cents"), posts_per_month: read<number>("posts_per_month"), max_revisions: read<number>("max_revisions"), platforms_count: read<number>("platforms_count"),
      legal_name: read<string>("legal_name"), billing_email: read<string | null>("billing_email", false) ?? email, country: read<string>("country"), start_date: read<string>("start_date"), billing_day: read<number | null>("billing_day", false) };
    const extra = (form.extra ?? "").trim().slice(0, 5000);
    const pack = patch.package_id ? must(await db.from("packages").select("name,upfront_percent,remainder_day").eq("agency_id", m.agencyId).eq("id", patch.package_id).single()) : null;
    const pkg = pack?.name ?? "Custom", plan = payPlan(pack ?? {});
    const agency = must(await db.from("agencies").select("*").eq("id", m.agencyId).single());
    let id = form.client, name: string;
    if (id === "new") {
      name = parseField({ key: "name", label: "Client name", type: "text", required: true }, form.new_name) as string;
      id = must(await db.from("clients").insert({ agency_id: m.agencyId, name, owner_id: m.id, stage: "Qualified", ...patch }).select("id").single()).id;
    } else {
      name = (await agencyClient(m.agencyId, id)).name;
      const { data: busy } = await db.from("contracts").select("id").eq("client_id", id).in("status", ["Preparing", "Sent"]).limit(1);
      if (busy?.length) throw new Error("A contract is already open for this client. Cancel it before sending a new one.");
      must(await db.from("clients").update(patch).eq("agency_id", m.agencyId).eq("id", id).select("id"));
    }
    const terms: Terms = { agency: agency.name, client: name, legal_name: patch.legal_name, country: patch.country, package: pkg, monthly_retainer_cents: patch.monthly_retainer_cents,
      posts_per_month: patch.posts_per_month, max_revisions: patch.max_revisions, platforms_count: patch.platforms_count, start_date: patch.start_date, billing_day: patch.billing_day, payment_terms_days: agency.payment_terms_days,
      upfront_percent: plan.upfront_percent, remainder_day: plan.remainder_day };
    const { data, error } = await db.from("contracts").insert({ agency_id: m.agencyId, client_id: id, name: `Retainer Agreement - ${name}`, monthly_retainer_cents: terms.monthly_retainer_cents, terms, body: contractText(agency.contract_template, terms, extra) }).select("id").single();
    if (error?.code === "23505") throw new Error("A contract is already open for this client. Cancel it before sending a new one.");
    if (error) throw new Error(error.message);
    await done();
    return { ok: true, data: data.id };
  } catch (e) { return fail(e); }
}

export async function cancelContract(id: string): Promise<Result> {
  try {
    const m = await assertMember("admin");
    const r = must(await admin().from("contracts").update({ status: "Cancelled" }).eq("agency_id", m.agencyId).eq("id", id).in("status", ["Preparing", "Sent"]).select("id"));
    if (!r.length) throw new Error("Only an open contract can be cancelled.");
    return done();
  } catch (e) { return fail(e); }
}

export async function createInvoice(clientId: string, description: string, amount: string, to?: string): Promise<Result<string>> {
  try {
    const m = await assertMember("admin");
    const client = await agencyClient(m.agencyId, clientId);
    if (!env.sandbox && !(await getSecret(m.agencyId, "stripe"))) throw new Error("Connect Stripe in Settings first.");
    const email = parseField({ key: "email", label: "Email", type: "email", required: true }, to || client.billing_email || client.email) as string;
    const cents = parseField({ key: "amount", label: "Amount", type: "money", required: true, min: 1 }, amount) as number;
    const name = parseField({ key: "name", label: "Description", type: "text", required: true }, description) as string;
    const { id } = must(await admin().from("invoices").insert({ agency_id: m.agencyId, client_id: clientId, name, amount_cents: cents, email }).select("id").single());
    if (!client.billing_email) must(await admin().from("clients").update({ billing_email: email }).eq("id", clientId).select("id"));
    await done();
    return { ok: true, data: id };
  } catch (e) { return fail(e); }
}

/** For bank transfers and other payments outside Stripe. Starts the same automations as a Stripe payment. */
export async function markInvoicePaid(id: string): Promise<Result> {
  try {
    const m = await assertMember("admin");
    const db = admin();
    const inv = must(await db.from("invoices").select("*").eq("agency_id", m.agencyId).eq("id", id).single());
    if (!["Sent", "Overdue"].includes(inv.status)) throw new Error("Only a sent invoice can be marked as paid.");
    if (inv.stripe_invoice_id) {
      const stripe = await agencyStripe(m.agencyId);
      if (!stripe) throw new Error("Stripe isn't connected.");
      await stripe.invoices.pay(inv.stripe_invoice_id, { paid_out_of_band: true });
    }
    must(await db.from("invoices").update({ status: "Paid", paid_at: new Date().toISOString() }).eq("id", id).in("status", ["Sent", "Overdue"]).select("id"));
    return done();
  } catch (e) { return fail(e); }
}

export async function voidInvoice(id: string): Promise<Result> {
  try {
    const m = await assertMember("admin");
    const db = admin();
    const inv = must(await db.from("invoices").select("*").eq("agency_id", m.agencyId).eq("id", id).single());
    if (!["Preparing", "Sent", "Overdue"].includes(inv.status)) throw new Error("This invoice can't be voided.");
    if (inv.stripe_invoice_id) {
      const stripe = await agencyStripe(m.agencyId);
      if (!stripe) throw new Error("Stripe isn't connected.");
      const live = await stripe.invoices.retrieve(inv.stripe_invoice_id);
      if (live.status === "draft") await stripe.invoices.del(inv.stripe_invoice_id);
      else if (live.status === "open") await stripe.invoices.voidInvoice(inv.stripe_invoice_id);
      else if (live.status === "paid") throw new Error("This invoice is already paid in Stripe.");
    }
    must(await db.from("invoices").update({ status: "Void" }).eq("id", id).select("id"));
    return done();
  } catch (e) { return fail(e); }
}

export async function saveReceipt(expenseId: string, path: string | null): Promise<Result> {
  try {
    const m = await assertMember("admin");
    if (path && !path.startsWith(`${m.agencyId}/receipts/`)) throw new Error("Invalid file.");
    must(await admin().from("expenses").update({ receipt_path: path }).eq("agency_id", m.agencyId).eq("id", expenseId).select("id"));
    return done();
  } catch (e) { return fail(e); }
}


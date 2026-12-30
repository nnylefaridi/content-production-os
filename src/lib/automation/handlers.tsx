import { installmentName, isSplit, payPlan, periodOn, splitRetainer } from "../billing";
import { issueDueInstallments } from "../installments";
import { contractPdf } from "../contract";
import { contractText, type Terms } from "../contract-text";
import { contractLink, openPixel } from "../contract-track";
import { hmac, token } from "../crypto";
import { ContractEmail, NoticeEmail, ReviewEmail, WelcomeEmail } from "../emails";
import { env } from "../env";
import { isoDay, money, slugify } from "../format";
import { Permanent, getSecret, secretOrSandbox } from "../integrations";
import { sendMail } from "../mail";
import { noticeFor } from "../notices";
import { createEnvelope, distribute, getEnvelope } from "../providers/documenso";
import { createChannel, invite, say } from "../providers/slack";
import { sendInvoice, startMonthlyBilling, stopMonthlyBilling, stripeFor } from "../providers/stripe";
import { safeRequest } from "../safe-fetch";
import { admin, must, type Row } from "../supabase/admin";

/**
 * One automation step. It must be safe to run twice: check what already exists before creating it.
 * The returned text is shown in Settings → Automations.
 */
export type Handler = { name: string; on: string[] | "*"; run: (e: Row<"events">) => Promise<string | void> };

const now = () => new Date().toISOString();
const get = {
  agency: async (id: string) => must(await admin().from("agencies").select("*").eq("id", id).single()),
  client: async (id: string | null) => { if (!id) throw new Permanent("This record has no client."); return must(await admin().from("clients").select("*").eq("id", id).single()); },
  contract: async (id: string | null) => must(await admin().from("contracts").select("*").eq("id", id!).single()),
  invoice: async (id: string | null) => must(await admin().from("invoices").select("*").eq("id", id!).single()),
};
const setClient = async (id: string, v: Partial<Row<"clients">>) => void must(await admin().from("clients").update(v).eq("id", id).select("id"));
const advance = async (id: string, stage: string) => { const r = await admin().rpc("advance_stage", { p_client: id, p_stage: stage }); if (r.error) throw new Error(r.error.message); };
const portalUrl = (clientId: string) => `${env.appUrl}/portal/${clientId}`;

export const handlers: Handler[] = [
  // ── Sales ──────────────────────────────────────────────
  {
    name: "Send contract for signature", on: ["contract.requested"],
    async run(e) {
      const c = await get.contract(e.entity_id);
      if (c.status !== "Preparing") return "Already sent";
      const client = await get.client(c.client_id);
      const agency = await get.agency(c.agency_id);
      if (!client.email) throw new Permanent("The client has no email address.");
      const provider = await secretOrSandbox(c.agency_id, "documenso", "Documenso");
      const db = admin();
      let signing_url: string | null, extra: Partial<Row<"contracts">> = {};
      if (provider) {
        let id = c.document_id;
        if (!id) {
          const terms = c.terms as unknown as Terms;
          const { pdf, pages } = await contractPdf(c.name, c.body || contractText(agency.contract_template, terms), terms);
          id = await createEnvelope(provider, { title: c.name, externalId: c.id, pdf, page: pages, email: client.email, name: client.contact_name || client.name, back: `${contractLink(c.view_token)}?signed=1` });
          must(await db.from("contracts").update({ document_id: id, provider: "documenso" }).eq("id", c.id).select("id"));
        }
        const draft = (await getEnvelope(provider, id)).status === "DRAFT";
        signing_url = draft ? await distribute(provider, id) : c.signing_url;
        // kept right away: Documenso gives the link once, and the email below can still fail
        if (draft) must(await db.from("contracts").update({ signing_url }).eq("id", c.id).select("id"));
      } else {
        signing_url = contractLink(c.view_token); // signed on our own page
        extra = { provider: "sandbox" };
      }
      const plan = payPlan(c.terms), due = splitRetainer(c.monthly_retainer_cents, plan.upfront_percent);
      await sendMail({ agencyId: agency.id, clientId: client.id, kind: "contract", to: client.email, dedupeKey: `contract_${c.id}`, subject: `Your agreement with ${agency.name}`,
        body: <ContractEmail name={client.contact_name?.split(" ")[0] || client.name} agency={agency.name} monthly={money(c.monthly_retainer_cents)} dueNow={isSplit(plan) ? money(due.upfront) : undefined} url={contractLink(c.view_token)} pixel={openPixel(c.view_token)} /> });
      must(await db.from("contracts").update({ ...extra, signing_url, status: "Sent", sent_at: now(), sent_to: client.email }).eq("id", c.id).eq("status", "Preparing").select("id"));
      return provider ? `Emailed to ${client.email}, signed with Documenso` : `Emailed to ${client.email}. Simulated: signing page created`;
    },
  },
  {
    name: "Move client to Contract Sent", on: ["contract.sent"],
    async run(e) { await setClient(e.client_id!, { contract_sent_at: now() }); await advance(e.client_id!, "Contract Sent"); },
  },
  {
    name: "Move client to Contract Signed", on: ["contract.signed"],
    async run(e) { await setClient(e.client_id!, { contract_signed_at: now() }); await advance(e.client_id!, "Contract Signed"); },
  },
  {
    name: "Create first invoice", on: ["contract.signed"],
    async run(e) {
      const c = await get.contract(e.entity_id);
      const client = await get.client(c.client_id);
      const plan = payPlan(c.terms), split = isSplit(plan), amounts = splitRetainer(c.monthly_retainer_cents, plan.upfront_percent);
      const pkg = (c.terms as Terms | null)?.package || client.legal_name || client.name;
      const signedOn = (c.signed_at ?? new Date().toISOString()).slice(0, 10);
      const r = await admin().from("invoices").insert({
        agency_id: c.agency_id, client_id: c.client_id, contract_id: c.id, kind: "first", amount_cents: amounts.upfront,
        name: split ? installmentName(pkg, 1, 1, 2) : `First month · ${client.legal_name || client.name}`, email: client.billing_email || client.email,
        installment: split ? 1 : null, period_on: split ? periodOn(signedOn) : null,
      });
      if (r.error?.code === "23505") return "Already created";
      if (r.error) throw new Error(r.error.message);
      if (split) await issueDueInstallments();
      return money(amounts.upfront);
    },
  },

  // ── Invoicing ──────────────────────────────────────────
  {
    name: "Send invoice", on: ["invoice.requested"],
    async run(e) {
      const inv = await get.invoice(e.entity_id);
      if (inv.status !== "Preparing") return "Already sent";
      const client = await get.client(inv.client_id);
      const agency = await get.agency(inv.agency_id);
      const secret = await secretOrSandbox(inv.agency_id, "stripe", "Stripe");
      const due = isoDay(new Date(Date.now() + agency.payment_terms_days * 86400_000));
      let set: Partial<Row<"invoices">>;
      if (secret) {
        const s = await sendInvoice(stripeFor(secret), inv, client, agency.payment_terms_days);
        set = { provider: "stripe", hosted_url: s.hosted_invoice_url, pdf_url: s.invoice_pdf, name: inv.installment ? `${s.number} · ${inv.name}` : `${s.number} · ${client.legal_name || client.name}` };
      } else {
        const t = inv.sandbox_token ?? token();
        set = { provider: "sandbox", sandbox_token: t, hosted_url: `${env.appUrl}/sandbox/pay/${t}` };
      }
      // no-op if Stripe's "paid" webhook got here first
      const r = await admin().from("invoices").update({ ...set, status: "Sent", due_on: due }).eq("id", inv.id).eq("status", "Preparing");
      if (r.error) throw new Error(r.error.message);
      return secret ? "Sent with Stripe" : "Simulated: payment page created";
    },
  },
  {
    name: "Move client to Invoice Sent", on: ["invoice.sent"],
    async run(e) {
      if ((await get.invoice(e.entity_id)).kind !== "first" || !e.client_id) return "Not a first invoice";
      await setClient(e.client_id, { invoice_sent_at: now() });
      await advance(e.client_id, "Invoice Sent");
    },
  },

  // ── First payment → onboarding ─────────────────────────
  ...firstPayment("Move client to Paid - Onboarding", async (e, inv, client) => {
    await setClient(client.id, { invoice_paid_at: inv.paid_at ?? now() });
    await advance(client.id, "Paid - Onboarding");
  }),
  ...firstPayment("Create client portal", async (e, inv, client) => {
    if (!client.email) throw new Permanent("The client has no email address.");
    must(await admin().from("client_users").upsert({ agency_id: client.agency_id, client_id: client.id, email: client.email },
      { onConflict: "client_id,email", ignoreDuplicates: true }).select("id"));
    return `Access for ${client.email}`;
  }),
  ...firstPayment("Send welcome email", async (e, inv, client) => {
    if (!client.email) throw new Permanent("The client has no email address.");
    const agency = await get.agency(client.agency_id);
    const sent = await sendMail({
      agencyId: agency.id, clientId: client.id, kind: "welcome", to: client.email, dedupeKey: `welcome_${client.id}`,
      subject: "Welcome on board: next steps",
      body: <WelcomeEmail name={client.contact_name?.split(" ")[0] || client.name} agency={agency.name} message={agency.welcome_message}
        formUrl={`${env.appUrl}/onboarding/${client.onboarding_token}`} portalUrl={portalUrl(client.id)} />,
    });
    if (!client.onboarding_sent_at) await setClient(client.id, { onboarding_sent_at: now() });
    return sent ? `Sent to ${client.email}` : "Already sent";
  }),
  ...firstPayment("Create Slack channel", async (e, inv, client) => {
    const suffix = client.id.slice(0, 4);
    const s = await getSecret(client.agency_id, "slack"); // optional: skipped when not connected
    if (!s) {
      if (client.slack_channel_id) return "Already created";
      if (!env.sandbox) return "Skipped: Slack isn't connected";
      const name = `${slugify(client.name)}-${suffix}`;
      await setClient(client.id, { slack_channel_id: "sandbox", slack_channel_name: name });
      return `Simulated: #${name}`;
    }
    // The channel is saved before the invites, so a retry invites people instead of making a second channel.
    let id = client.slack_channel_id, name = client.slack_channel_name;
    if (!id) {
      ({ id, name } = await createChannel(s.botToken, slugify(client.name), suffix));
      await setClient(client.id, { slack_channel_id: id, slack_channel_name: name });
    }
    await invite(s.botToken, id, s.inviteUserIds);
    await say(s.botToken, id, `*${client.name}* just paid their first invoice. The onboarding form is on its way to them.`);
    return `#${name}`;
  }),
  ...firstPayment("Start monthly billing", async (e, inv, client) => {
    if (client.stripe_schedule_id) return "Already started";
    const { data: signed } = await admin().from("contracts").select("terms").eq("client_id", client.id).eq("status", "Signed").order("signed_at", { ascending: false }).limit(1).maybeSingle();
    if (isSplit(payPlan(signed?.terms))) return "Split installments are issued by the worker, not a Stripe subscription";
    if (inv.provider !== "stripe") return "Skipped: this invoice wasn't paid through Stripe";
    const secret = await getSecret(client.agency_id, "stripe");
    if (!secret) throw new Permanent("Stripe isn't connected.");
    const agency = await get.agency(client.agency_id);
    const r = await startMonthlyBilling(stripeFor(secret), client, new Date(inv.paid_at ?? Date.now()), agency.payment_terms_days, inv.id);
    await setClient(client.id, { stripe_schedule_id: r.id });
    return `Next invoice ${isoDay(r.start)}`;
  }),
  {
    name: "Stop monthly billing", on: ["client.stage_changed"],
    async run(e) {
      const client = await get.client(e.client_id);
      if (!["Inactive", "Lost"].includes(client.stage) || !client.stripe_schedule_id) return "Nothing to stop";
      const secret = await getSecret(client.agency_id, "stripe");
      if (!secret) throw new Permanent("Stripe isn't connected, so the subscription could not be cancelled. Cancel it in Stripe.");
      await stopMonthlyBilling(stripeFor(secret), client.stripe_schedule_id);
      await setClient(client.id, { stripe_schedule_id: null });
      return "Subscription cancelled in Stripe";
    },
  },

  // ── Onboarding ─────────────────────────────────────────
  {
    name: "Activate client", on: ["onboarding.submitted"],
    async run(e) {
      const c = await get.client(e.client_id);
      if (c.stage !== "Paid - Onboarding") return `Left in ${c.stage}`;
      await setClient(c.id, { closed_at: now() });
      await advance(c.id, "Closed - Active Client");
    },
  },

  // ── Fulfillment ────────────────────────────────────────
  {
    name: "Tell client content is ready", on: ["content.ready_for_review"],
    async run(e) {
      const db = admin();
      if (!e.client_id) return "No client on this content";
      const users = must(await db.from("client_users").select("email").eq("client_id", e.client_id));
      if (!users.length) return "Client has no portal access";
      const { count } = await db.from("content_items").select("id", { count: "exact", head: true }).eq("client_id", e.client_id).eq("status", "Ready for Client Review");
      if (!count) return "Nothing waiting any more";
      const agency = await get.agency(e.agency_id);
      const hour = new Date(e.created_at).toISOString().slice(0, 13); // at most one email per client per hour
      let sent = 0;
      for (const u of users)
        if (await sendMail({ agencyId: e.agency_id, clientId: e.client_id, kind: "review", to: u.email, dedupeKey: `review_${e.client_id}_${u.email}_${hour}`,
          subject: "Content is waiting for your approval", body: <ReviewEmail count={count} agency={agency.name} portalUrl={portalUrl(e.client_id)} /> })) sent++;
      return sent ? `Emailed ${sent}` : "Already emailed this hour";
    },
  },
  {
    name: "Create revision task", on: ["content.changes_requested"],
    async run(e) {
      const db = admin();
      const item = must(await db.from("content_items").select("*").eq("id", e.entity_id!).single());
      const { data: review } = await db.from("content_reviews").select("feedback").eq("content_id", item.id).eq("decision", "changes_requested")
        .order("created_at", { ascending: false }).limit(1).maybeSingle();
      const { count } = await db.from("tasks").select("id", { count: "exact", head: true }).eq("content_id", item.id).neq("status", "Done").like("name", "Revise:%");
      if (count) return "A revision task is already open";
      must(await db.from("tasks").insert({ agency_id: e.agency_id, client_id: item.client_id, content_id: item.id, assignee_id: item.assignee_id,
        name: `Revise: ${item.title}`, priority: "High", notes: review?.feedback }).select("id"));
    },
  },
  {
    name: "Create posts", on: ["content.scheduled", "content.published"],
    async run(e) {
      const db = admin();
      const item = must(await db.from("content_items").select("*").eq("id", e.entity_id!).single());
      if (!item.platforms.length) return "No platforms set";
      must(await db.from("posts").upsert(item.platforms.map((platform) => ({
        agency_id: item.agency_id, client_id: item.client_id, content_id: item.id, name: item.title, platform, publish_date: item.publish_date,
      })), { onConflict: "content_id,platform", ignoreDuplicates: true }).select("id"));
      if (item.status === "Published") must(await db.from("posts").update({ status: "Published" }).eq("content_id", item.id).select("id"));
      return item.platforms.join(", ");
    },
  },

  // ── Telling the team ───────────────────────────────────
  {
    name: "Notify the team", on: ["lead.created", "meeting.booked", "contract.viewed", "contract.signed", "contract.declined", "invoice.paid", "invoice.overdue", "onboarding.submitted", "content.approved", "content.changes_requested"],
    async run(e) {
      const n = await noticeFor(e);
      if (!n?.to.length) return "Nobody to tell";
      const r = await admin().from("notices").upsert(n.to.map((p) => ({ agency_id: e.agency_id, member_id: p.id, event_id: e.id, title: n.title, detail: n.detail, link: n.link })), { onConflict: "member_id,event_id", ignoreDuplicates: true });
      if (r.error) throw new Error(r.error.message);
      return `Told ${n.to.map((p) => p.name || p.email).join(", ")}`;
    },
  },
  {
    // only what can't wait until someone opens the app
    name: "Email the team", on: ["contract.signed", "contract.declined", "invoice.paid"],
    async run(e) {
      const n = await noticeFor(e);
      if (!n?.to.length) return "Nobody to tell";
      const agency = await get.agency(e.agency_id);
      for (const p of n.to) await sendMail({ agencyId: e.agency_id, kind: "notice", to: p.email, dedupeKey: `notice_${e.id}_${p.id}`, subject: n.title, body: <NoticeEmail agency={agency.name} title={n.title} text={n.detail} url={`${env.appUrl}${n.link}`} /> });
      return `Emailed ${n.to.length}`;
    },
  },

  // ── Your own tools ─────────────────────────────────────
  {
    name: "Outgoing webhooks", on: "*",
    async run(e) {
      const db = admin();
      const endpoints = must(await db.from("webhook_endpoints").select("*").eq("agency_id", e.agency_id).eq("active", true))
        .filter((w) => !w.event_types.length || w.event_types.includes(e.type));
      if (!endpoints.length) return;
      const done = new Set(must(await db.from("webhook_deliveries").select("endpoint_id,delivered_at").eq("event_id", e.id)).filter((d) => d.delivered_at).map((d) => d.endpoint_id));
      const body = JSON.stringify({ id: e.id, type: e.type, created_at: e.created_at, client_id: e.client_id, data: e.payload });
      const failed: string[] = [];
      await Promise.all(endpoints.filter((w) => !done.has(w.id)).map(async (w) => {
        const ts = Math.floor(Date.now() / 1000);
        const r = await safeRequest(w.url, { method: "POST", body, headers: {
          "Content-Type": "application/json", "Content-Length": String(Buffer.byteLength(body)), "X-ContentOS-Event": e.type,
          "X-ContentOS-Signature": `t=${ts},v1=${hmac(w.secret, `${ts}.${body}`)}` } }).catch((err: Error) => ({ status: 0, text: err.message }));
        const ok = r.status >= 200 && r.status < 300;
        if (!ok) failed.push(new URL(w.url).host);
        await db.from("webhook_deliveries").upsert({ agency_id: e.agency_id, endpoint_id: w.id, event_id: e.id, response_status: r.status || null,
          error: ok ? null : r.text.slice(0, 300), delivered_at: ok ? now() : null, attempts: e.attempts }, { onConflict: "endpoint_id,event_id" });
      }));
      if (failed.length) throw new Error(`Webhook failed: ${failed.join(", ")}`);
      return `Delivered to ${endpoints.length}`;
    },
  },
];

function firstPayment(name: string, run: (e: Row<"events">, inv: Row<"invoices">, client: Row<"clients">) => Promise<string | void>): Handler[] {
  return [{
    name, on: ["invoice.paid"],
    async run(e) {
      const inv = await get.invoice(e.entity_id);
      if (inv.kind !== "first") return "Not a first invoice";
      return run(e, inv, await get.client(inv.client_id));
    },
  }];
}


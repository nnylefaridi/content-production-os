"use server";

import { revalidatePath } from "next/cache";
import { hmac, token } from "@/lib/crypto";
import { InviteEmail, PortalInviteEmail, WelcomeEmail } from "@/lib/emails";
import { EVENT_TYPES } from "@/lib/entities";
import { env } from "@/lib/env";
import { getSecret, saveSecret, type Provider } from "@/lib/integrations";
import { kick } from "@/lib/automation/kick";
import { sendMail } from "@/lib/mail";
import { testCalKey } from "@/lib/providers/cal";
import { testDocumenso } from "@/lib/providers/documenso";
import { slack } from "@/lib/providers/slack";
import { stripeFor } from "@/lib/providers/stripe";
import { safeRequest } from "@/lib/safe-fetch";
import { assertMember } from "@/lib/session";
import { admin, must } from "@/lib/supabase/admin";
import type { Result } from "./records";

const fail = (e: unknown): { ok: false; error: string } => ({ ok: false, error: e instanceof Error ? e.message : "Something went wrong." });
const ok = (): Result => { revalidatePath("/", "layout"); return { ok: true }; };
const isEmail = (s: string) => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(s);
type Form = Record<string, string>;

export async function saveAgency(f: Form): Promise<Result> {
  try {
    const m = await assertMember("admin");
    const name = f.name?.trim(), slug = f.slug?.trim().toLowerCase(), days = Number(f.payment_terms_days);
    if (!name) throw new Error("Add a name.");
    if (!/^[a-z0-9][a-z0-9-]{1,60}$/.test(slug)) throw new Error("The booking address can use lowercase letters, numbers and dashes.");
    if (!Number.isInteger(days) || days < 0 || days > 90) throw new Error("Payment terms must be 0 to 90 days.");
    if (f.sender_email && !isEmail(f.sender_email)) throw new Error("Enter a valid sender email.");
    if (f.reply_to && !isEmail(f.reply_to)) throw new Error("Enter a valid reply-to email.");
    const cal = (f.cal_link ?? "").trim().replace(/^https?:\/\/(www\.)?cal\.com\//, "").replace(/^\/+/, "");
    if (cal && !/^[\w./-]+$/.test(cal)) throw new Error("Enter your Cal.com link, for example cal.com/you/discovery.");
    const { error } = await admin().from("agencies").update({ name, slug, payment_terms_days: days, sender_name: f.sender_name?.trim() || null, sender_email: f.sender_email?.trim() || null, reply_to: f.reply_to?.trim() || null,
      cal_link: cal || null, contract_template: f.contract_template?.trim() || null }).eq("id", m.agencyId);
    if (error) throw new Error(error.code === "23505" ? "That booking address is taken." : error.message);
    return ok();
  } catch (e) { return fail(e); }
}

/** Checks the credentials with the service before saving them. */
export async function connect(provider: Provider, f: Form): Promise<Result<string>> {
  try {
    const m = await assertMember("admin");
    const agency = must(await admin().from("agencies").select("webhook_token").eq("id", m.agencyId).single());
    const v = (k: string) => (f[k] ?? "").trim();
    if (provider === "stripe") {
      const old = await getSecret(m.agencyId, "stripe");
      const apiKey = v("apiKey") || old?.apiKey;
      if (!apiKey || !/^(sk|rk)_(test|live)_/.test(apiKey)) throw new Error("Paste a Stripe secret or restricted key (sk_… or rk_…).");
      let webhookSecret = v("webhookSecret") || (apiKey === old?.apiKey ? old?.webhookSecret : undefined);
      const stripe = stripeFor({ apiKey });
      await stripe.invoices.list({ limit: 1 });
      if (!webhookSecret && env.appUrl.startsWith("https://")) {
        const hook = await stripe.webhookEndpoints.create({ url: `${env.appUrl}/api/webhooks/stripe/${agency.webhook_token}`,
          enabled_events: ["invoice.finalized", "invoice.sent", "invoice.paid", "invoice.voided", "invoice.overdue", "invoice.marked_uncollectible"] });
        webhookSecret = hook.secret;
      }
      if (!webhookSecret) throw new Error("Stripe can't reach a local address. Run the `stripe listen` command shown below and paste the signing secret it prints.");
      await saveSecret(m.agencyId, "stripe", { apiKey, webhookSecret }, { mode: apiKey.includes("_test_") ? "test" : "live", hint: apiKey.slice(-4) });
    } else if (provider === "documenso") {
      const old = await getSecret(m.agencyId, "documenso");
      const s = { url: v("url") || "https://app.documenso.com", apiKey: v("apiKey") || old?.apiKey || "", webhookSecret: old?.webhookSecret ?? token() };
      if (!s.apiKey) throw new Error("Paste a Documenso API token.");
      await testDocumenso(s);
      await saveSecret(m.agencyId, "documenso", s, { url: s.url, webhookSecret: s.webhookSecret });
    } else if (provider === "cal") {
      const old = await getSecret(m.agencyId, "cal");
      const webhookSecret = old?.webhookSecret ?? token();
      const apiKey = v("apiKey") || old?.apiKey;
      if (apiKey && !apiKey.startsWith("cal_")) throw new Error("Paste a Cal.com API key (cal_…).");
      if (apiKey) await testCalKey(apiKey);
      await saveSecret(m.agencyId, "cal", { webhookSecret, ...(apiKey ? { apiKey } : {}) }, { webhookSecret, ...(apiKey ? { hint: apiKey.slice(-4) } : {}) });
    } else if (provider === "slack") {
      const old = await getSecret(m.agencyId, "slack");
      const botToken = v("botToken") || old?.botToken || "";
      const inviteUserIds = v("inviteUserIds").split(/[\s,]+/).filter(Boolean);
      if (!botToken.startsWith("xoxb-")) throw new Error("Paste the bot token that starts with xoxb-.");
      if (!inviteUserIds.length || inviteUserIds.some((x) => !/^[UW][A-Z0-9]+$/.test(x))) throw new Error("Add at least one Slack member ID (like U0123ABC). The channels are private, so nobody sees them without an invite.");
      const team = await slack(botToken).auth.test();
      await saveSecret(m.agencyId, "slack", { botToken, inviteUserIds }, { team: team.team ?? "", inviteUserIds });
    } else if (provider === "resend") {
      const apiKey = v("apiKey");
      if (!apiKey.startsWith("re_")) throw new Error("Paste a Resend API key (re_…).");
      await saveSecret(m.agencyId, "resend", { apiKey }, { hint: apiKey.slice(-4) });
    } else throw new Error("Unknown integration.");
    return ok() as Result<string>;
  } catch (e) { return fail(e); }
}

export async function disconnect(provider: Provider): Promise<Result> {
  try {
    const m = await assertMember("admin");
    must(await admin().from("integrations").delete().eq("agency_id", m.agencyId).eq("provider", provider).select("provider"));
    return ok();
  } catch (e) { return fail(e); }
}

export async function addWebhook(url: string, events: string[]): Promise<Result<string>> {
  try {
    const m = await assertMember("admin");
    if (!URL.canParse(url) || !/^https?:$/.test(new URL(url).protocol)) throw new Error("Enter a full URL starting with https://.");
    if (events.some((e) => !(EVENT_TYPES as readonly string[]).includes(e))) throw new Error("Unknown event.");
    const secret = `whsec_${token()}`;
    must(await admin().from("webhook_endpoints").insert({ agency_id: m.agencyId, url, event_types: events, secret }).select("id"));
    revalidatePath("/settings");
    return { ok: true, data: secret };
  } catch (e) { return fail(e); }
}
export async function removeWebhook(id: string): Promise<Result> {
  try {
    const m = await assertMember("admin");
    must(await admin().from("webhook_endpoints").delete().eq("agency_id", m.agencyId).eq("id", id).select("id"));
    return ok();
  } catch (e) { return fail(e); }
}
export async function testWebhook(id: string): Promise<Result<string>> {
  try {
    const m = await assertMember("admin");
    const w = must(await admin().from("webhook_endpoints").select("*").eq("agency_id", m.agencyId).eq("id", id).single());
    const body = JSON.stringify({ id: "test", type: "test", created_at: new Date().toISOString(), data: {} }), ts = Math.floor(Date.now() / 1000);
    const r = await safeRequest(w.url, { method: "POST", body, headers: { "Content-Type": "application/json", "Content-Length": String(Buffer.byteLength(body)),
      "X-ContentOS-Event": "test", "X-ContentOS-Signature": `t=${ts},v1=${hmac(w.secret, `${ts}.${body}`)}` } });
    if (r.status < 200 || r.status >= 300) throw new Error(`The endpoint answered ${r.status}.`);
    return { ok: true, data: `Delivered (${r.status})` };
  } catch (e) { return fail(e); }
}

export async function retryEvent(id: string): Promise<Result> {
  try {
    const m = await assertMember("admin");
    const r = must(await admin().from("events").update({ status: "pending", attempts: 0, error: null, next_attempt_at: new Date().toISOString() })
      .eq("agency_id", m.agencyId).eq("id", id).or("status.eq.failed,and(status.eq.pending,attempts.gt.0)").select("id"));
    if (!r.length) throw new Error("This event isn't waiting for a retry.");
    await kick();
    return ok();
  } catch (e) { return fail(e); }
}

// ── Team ────────────────────────────────────────────────
export async function inviteMember(f: Form): Promise<Result> {
  try {
    const m = await assertMember("admin");
    const email = (f.email ?? "").trim().toLowerCase(), role = f.role === "admin" ? "admin" : "member";
    if (!isEmail(email)) throw new Error("Enter a valid email address.");
    if (role === "admin" && m.role !== "owner") throw new Error("Only the owner can add admins.");
    const { error } = await admin().from("members").insert({ agency_id: m.agencyId, email, name: f.name?.trim() ?? "", role });
    if (error) throw new Error(error.code === "23505" ? "This person is already on the team." : error.message);
    await sendMail({ agencyId: m.agencyId, kind: "invite", to: email, subject: `Join ${m.agency.name}`, body: InviteEmail({ url: `${env.appUrl}/login`, agency: m.agency.name }) });
    return ok();
  } catch (e) { return fail(e); }
}
export async function setMemberRole(id: string, role: string): Promise<Result> {
  try {
    const m = await assertMember("owner");
    if (role !== "admin" && role !== "member") throw new Error("Unknown role.");
    must(await admin().from("members").update({ role }).eq("agency_id", m.agencyId).eq("id", id).neq("role", "owner").select("id"));
    return ok();
  } catch (e) { return fail(e); }
}
export async function removeMember(id: string): Promise<Result> {
  try {
    const m = await assertMember("admin");
    let q = admin().from("members").delete().eq("agency_id", m.agencyId).eq("id", id).neq("role", "owner");
    if (m.role !== "owner") q = q.eq("role", "member");
    if (!must(await q.select("id")).length) throw new Error("You can't remove this person.");
    return ok();
  } catch (e) { return fail(e); }
}

// ── Client portal access ────────────────────────────────
export async function addPortalUser(clientId: string, emailRaw: string): Promise<Result> {
  try {
    const m = await assertMember();
    const email = emailRaw.trim().toLowerCase();
    if (!isEmail(email)) throw new Error("Enter a valid email address.");
    const db = admin();
    must(await db.from("clients").select("id").eq("agency_id", m.agencyId).eq("id", clientId).single());
    const { error } = await db.from("client_users").insert({ agency_id: m.agencyId, client_id: clientId, email });
    if (error) throw new Error(error.code === "23505" ? "This person already has access." : error.message);
    await sendMail({ agencyId: m.agencyId, clientId, kind: "portal_invite", to: email, subject: `Your ${m.agency.name} client portal`,
      body: PortalInviteEmail({ url: `${env.appUrl}/login?next=/portal/${clientId}`, agency: m.agency.name }) });
    return ok();
  } catch (e) { return fail(e); }
}
export async function removePortalUser(id: string): Promise<Result> {
  try {
    const m = await assertMember();
    must(await admin().from("client_users").delete().eq("agency_id", m.agencyId).eq("id", id).select("id"));
    return ok();
  } catch (e) { return fail(e); }
}

export async function saveWelcome(message: string): Promise<Result> {
  try {
    const m = await assertMember("admin");
    must(await admin().from("agencies").update({ welcome_message: message.trim().slice(0, 5000) || null }).eq("id", m.agencyId).select("id"));
    return ok();
  } catch (e) { return fail(e); }
}
/** Sends the welcome email to yourself, with links that lead nowhere special. */
export async function testWelcome(message: string): Promise<Result> {
  try {
    const m = await assertMember("admin");
    await sendMail({ agencyId: m.agencyId, kind: "test", to: m.email, subject: "Test: Welcome on board", body: WelcomeEmail({ name: m.name.split(" ")[0], agency: m.agency.name, message: message.trim().slice(0, 5000), formUrl: env.appUrl, portalUrl: env.appUrl }) });
    return { ok: true };
  } catch (e) { return fail(e); }
}

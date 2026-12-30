import { render } from "@react-email/render";
import nodemailer from "nodemailer";
import type { ReactElement } from "react";
import { Resend } from "resend";
import { env } from "./env";
import { getSecret } from "./integrations";
import { admin } from "./supabase/admin";

type Mail = { agencyId?: string; clientId?: string | null; kind: string; to: string; subject: string; body: ReactElement; dedupeKey?: string };

const mailbox = (s: string) => {
  const v = s.replace(/[\r\n]/g, "").trim(), addr = /<([^>]+)>/.exec(v)?.[1] ?? v;
  return /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(addr) ? v : "";
};
/** Workspace reply-to wins over EMAIL_REPLY_TO. Empty means no Reply-To header, as before. */
export function replyToAddress(agency?: string | null) {
  const fromAgency = mailbox(agency ?? "");
  if (fromAgency) return fromAgency;
  if (!env.emailReplyTo) return undefined;
  const fromEnv = mailbox(env.emailReplyTo);
  if (!fromEnv) throw new Error("EMAIL_REPLY_TO isn't a valid email address.");
  return fromEnv;
}

/** Sends once per dedupeKey, however often the caller retries. Returns false if it was already sent. */
export async function sendMail(m: Mail): Promise<boolean> {
  const db = admin();
  let from = env.emailFrom, apiKey = process.env.RESEND_API_KEY, replyTo = replyToAddress();
  if (m.agencyId) {
    const { data: a } = await db.from("agencies").select("name,sender_name,sender_email,reply_to").eq("id", m.agencyId).single();
    const own = await getSecret(m.agencyId, "resend");
    const name = (a?.sender_name || a?.name || "").replace(/["<>\r\n]/g, "");
    if (own && a?.sender_email) { apiKey = own.apiKey; from = `"${name}" <${a.sender_email}>`; }
    else if (name) from = `"${name}" <${/<(.+)>/.exec(from)?.[1] ?? from}>`;
    replyTo = replyToAddress(a?.reply_to);
  }
  const provider = apiKey ? "resend" : process.env.SMTP_URL ? "smtp" : "log";

  const { data: log, error } = await db.from("email_log").insert({
    agency_id: m.agencyId, client_id: m.clientId, kind: m.kind, to_email: m.to, subject: m.subject, provider, dedupe_key: m.dedupeKey,
  }).select("id").single();
  if (error?.code === "23505") return false;
  if (error) throw new Error(error.message);

  try {
    const [html, text] = [await render(m.body), await render(m.body, { plainText: true })];
    if (apiKey) {
      const r = await new Resend(apiKey).emails.send({ from, to: m.to, subject: m.subject, html, text, ...(replyTo && { replyTo }) },
        m.dedupeKey ? { idempotencyKey: m.dedupeKey } : undefined);
      if (r.error) throw new Error(`Resend: ${r.error.message}`);
    } else if (process.env.SMTP_URL) {
      await nodemailer.createTransport(process.env.SMTP_URL).sendMail({ from, to: m.to, subject: m.subject, html, text, ...(replyTo && { replyTo }) });
    } else if (process.env.NODE_ENV === "production" && !env.sandbox) {
      throw new Error("Email isn't set up. Add RESEND_API_KEY or SMTP_URL.");
    } else console.log(`\n[email not configured] to ${m.to}: ${m.subject}${replyTo ? `\nReply-To: ${replyTo}` : ""}\n${text}\n`);
    return true;
  } catch (e) {
    await db.from("email_log").delete().eq("id", log!.id); // so a retry can send it
    throw e;
  }
}

import { decrypt, encrypt } from "./crypto";
import { env } from "./env";
import { admin, must } from "./supabase/admin";
import type { Json } from "./supabase/types";

export type Secrets = {
  stripe: { apiKey?: string; webhookSecret?: string; account?: string };
  documenso: { url: string; apiKey: string; webhookSecret: string };
  cal: { webhookSecret: string; apiKey?: string };
  slack: { botToken: string; inviteUserIds: string[] };
  resend: { apiKey: string };
};
export type Provider = keyof Secrets;

export async function getSecret<P extends Provider>(agencyId: string, provider: P): Promise<Secrets[P] | null> {
  const { data, error } = await admin().from("integrations").select("secret").eq("agency_id", agencyId).eq("provider", provider).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? JSON.parse(decrypt(data.secret, `${agencyId}:${provider}`)) : null;
}

export async function saveSecret<P extends Provider>(agencyId: string, provider: P, secret: Secrets[P], publicInfo: { [k: string]: Json } = {}) {
  must(await admin().from("integrations").upsert({
    agency_id: agencyId, provider, secret: encrypt(JSON.stringify(secret), `${agencyId}:${provider}`),
    public_info: publicInfo, updated_at: new Date().toISOString(),
  }).select("provider"));
}

/** Connected secret, or null when the step should be simulated. Throws a readable error otherwise. */
export async function secretOrSandbox<P extends Provider>(agencyId: string, provider: P, label: string) {
  const s = await getSecret(agencyId, provider);
  if (!s && !env.sandbox) throw new Permanent(`${label} isn't connected. Connect it in Settings, then retry.`);
  return s;
}

/** An error that retrying won't fix. */
export class Permanent extends Error {}

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable ${name}. See .env.example.`);
  return v;
}

export const env = {
  get appUrl() { return required("APP_URL").replace(/\/$/, ""); },
  get supabaseUrl() { return required("SUPABASE_URL"); },
  /** Where the browser uploads and opens files. */
  get supabasePublicUrl() { return (process.env.SUPABASE_PUBLIC_URL || required("SUPABASE_URL")).replace(/\/$/, ""); },
  get anonKey() { return required("SUPABASE_ANON_KEY"); },
  get serviceKey() { return required("SUPABASE_SERVICE_ROLE_KEY"); },
  get encryptionKey() { return required("ENCRYPTION_KEY"); },
  get emailFrom() { return process.env.EMAIL_FROM || "Content OS <hello@example.com>"; },
  get emailReplyTo() { return (process.env.EMAIL_REPLY_TO ?? "").trim(); },
  get allowSignup() { return process.env.ALLOW_SIGNUP === "true"; },
  /** On a one-agency server, the only address that can create the workspace. */
  get ownerEmail() { return (process.env.OWNER_EMAIL ?? "").trim().toLowerCase(); },
  get sandbox() { return process.env.SANDBOX === "true"; },
  get hosted() { return process.env.HOSTED === "true"; },
  get stripeConnect() {
    const key = process.env.STRIPE_PLATFORM_SECRET_KEY, clientId = process.env.STRIPE_CONNECT_CLIENT_ID;
    return key && clientId ? { key, clientId, webhookSecret: process.env.STRIPE_CONNECT_WEBHOOK_SECRET ?? "" } : null;
  },
};

/** Passes the visitor's address to Supabase Auth, so its rate limits count per visitor and not for the whole app. */
export function clientIp(h: Headers): Record<string, string> {
  const ip = h.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  return ip ? { "x-client-ip": ip } : {};
}

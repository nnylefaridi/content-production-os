"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ConfirmEmail, LoginEmail } from "@/lib/emails";
import { env } from "@/lib/env";
import { slugify } from "@/lib/format";
import { sendMail } from "@/lib/mail";
import { token } from "@/lib/crypto";
import { AGENCY_COOKIE, getMember, getUser, linkAccess } from "@/lib/session";
import { admin, must } from "@/lib/supabase/admin";
import { userDb } from "@/lib/supabase/server";

export type FormState = { error?: string; sent?: string } | null;
const emailOf = (fd: FormData) => String(fd.get("email") ?? "").trim().toLowerCase();
/** Without this, whoever finds a new server first could claim it. */
const notOwner = (email: string) => !env.allowSignup && !!env.ownerEmail && email !== env.ownerEmail;
const validEmail = (e: string) => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(e);
/** Only paths on this site, so a login link can't send someone elsewhere. */
const safeNext = (v: unknown) => { const s = String(v ?? ""); return /^\/[a-z0-9][a-z0-9/_-]*$/i.test(s) ? s : "/"; };

async function tooMany(email: string) {
  const { count } = await admin().from("email_log").select("id", { count: "exact", head: true }).eq("to_email", email).in("kind", ["login", "confirm"])
    .gte("created_at", new Date(Date.now() - 600_000).toISOString());
  return (count ?? 0) >= 5;
}

export async function signupOpen() {
  if (env.allowSignup) return true;
  const { count, error } = await admin().from("agencies").select("id", { count: "exact", head: true });
  return !error && count === 0;
}

export async function loginWithPassword(_: FormState, fd: FormData): Promise<FormState> {
  const { data, error } = await (await userDb()).auth.signInWithPassword({ email: emailOf(fd), password: String(fd.get("password") ?? "") });
  if (error) return { error: "That email and password don't match." };
  await linkAccess(data.user);
  redirect(safeNext(fd.get("next")));
}

export async function sendLoginLink(_: FormState, fd: FormData): Promise<FormState> {
  const email = emailOf(fd);
  if (!validEmail(email)) return { error: "Enter a valid email address." };
  // Same answer whether or not the account exists.
  const sent = { sent: `If ${email} has access, a login link is on its way.` };
  const db = admin();
  const [m, c] = await Promise.all([
    db.from("members").select("id,agency_id").eq("email", email).limit(1), db.from("client_users").select("id,agencies(name),agency_id").eq("email", email).limit(1)]);
  if ((!m.data?.length && !c.data?.length) || (await tooMany(email))) return sent;
  try {
    // Creating the account proves nothing: access is linked only after the emailed link is used.
    await db.auth.admin.createUser({ email }).catch(() => null);
    let link = await db.auth.admin.generateLink({ type: "magiclink", email });
    if (link.error) throw link.error;
    // An unconfirmed account may have been registered by someone else: drop its password before this link confirms it.
    if (!link.data.user.email_confirmed_at) {
      const r = await db.auth.admin.updateUserById(link.data.user.id, { password: token() });
      if (r.error) throw r.error;
      link = await db.auth.admin.generateLink({ type: "magiclink", email }); // the reset cancels earlier links
      if (link.error) throw link.error;
    }
    const url = `${env.appUrl}/auth/confirm?token_hash=${link.data.properties.hashed_token}&type=magiclink&next=${encodeURIComponent(safeNext(fd.get("next")))}`;
    const portal = !m.data?.length ? c.data?.[0] : undefined;
    await sendMail({ kind: "login", to: email, subject: "Your login link", agencyId: m.data?.[0]?.agency_id ?? portal?.agency_id, body: LoginEmail({ url, agency: portal?.agencies?.name }) });
  } catch (e) { console.error("Login email failed:", e instanceof Error ? e.message : e); return { error: "The email could not be sent. Try again in a minute." }; }
  return sent;
}

export async function signUp(_: FormState, fd: FormData): Promise<FormState> {
  if (!(await signupOpen())) return { error: "Sign-up is closed on this server." };
  const email = emailOf(fd), password = String(fd.get("password") ?? "");
  if (!validEmail(email)) return { error: "Enter a valid email address." };
  if (notOwner(email)) return { error: "Only the server's owner can sign up here." };
  if (password.length < 10) return { error: "Use a password with at least 10 characters." };
  if (await tooMany(email)) return { error: "Too many emails sent. Wait 10 minutes." };
  const sent = { sent: `Check ${email} for a confirmation link.` };
  // Invited people log in with a link, so nobody else can set a password for their address first.
  for (const t of ["members", "client_users"] as const)
    if ((await admin().from(t).select("id").eq("email", email).limit(1)).data?.length) return { error: "This email already has access. Use “Email me a login link” on the login page." };
  const link = await admin().auth.admin.generateLink({ type: "signup", email, password });
  if (link.error) return /registered|exists/i.test(link.error.message) ? sent : { error: link.error.message };
  try {
    const url = `${env.appUrl}/auth/confirm?token_hash=${link.data.properties.hashed_token}&type=signup&next=/start`;
    await sendMail({ kind: "confirm", to: email, subject: "Confirm your email", body: ConfirmEmail({ url }) });
  } catch (e) { return { error: `The email could not be sent. ${e instanceof Error ? e.message : ""}` }; }
  return sent;
}

/** Runs on a button click, so email scanners that open links don't use them up. */
export async function confirmLink(_: FormState, fd: FormData): Promise<FormState> {
  const type = fd.get("type") === "signup" ? "signup" : "magiclink";
  const { data, error } = await (await userDb()).auth.verifyOtp({ type, token_hash: String(fd.get("token_hash") ?? "") });
  if (error || !data.user) return { error: "This link has expired or was already used. Ask for a new one." };
  await linkAccess(data.user);
  redirect(safeNext(fd.get("next")));
}

export async function createAgency(_: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user?.email || !user.email_confirmed_at) redirect("/login");
  if (!(await signupOpen()) || notOwner(user.email.toLowerCase())) return { error: "New agencies can't be created on this server." };
  const name = String(fd.get("name") ?? "").trim(), yourName = String(fd.get("your_name") ?? "").trim();
  if (!name || name.length > 120 || !yourName) return { error: "Fill in both fields." };
  const db = admin();
  const agency = must(await db.from("agencies").insert({ name, slug: `${slugify(name).slice(0, 40) || "agency"}-${token(3)}` }).select("id").single());
  must(await db.from("members").insert({ agency_id: agency.id, user_id: user.id, email: user.email.toLowerCase(), name: yourName, role: "owner" }).select("id"));
  must(await db.from("packages").insert([
    { agency_id: agency.id, name: "Starter", monthly_retainer_cents: 150000, posts_per_month: 12, max_revisions: 1, platforms_count: 2 },
    { agency_id: agency.id, name: "Growth", monthly_retainer_cents: 300000, posts_per_month: 24, max_revisions: 2, platforms_count: 3 },
    { agency_id: agency.id, name: "Scale", monthly_retainer_cents: 550000, posts_per_month: 40, max_revisions: 3, platforms_count: 4 },
  ]).select("id"));
  (await cookies()).set(AGENCY_COOKIE, agency.id, { httpOnly: true, sameSite: "lax", path: "/" });
  redirect("/settings");
}

export async function switchAgency(id: string) {
  const m = await getMember();
  if (m?.all.some((a) => a.id === id)) (await cookies()).set(AGENCY_COOKIE, id, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 31536000 });
  redirect("/");
}

export async function logout() {
  await (await userDb()).auth.signOut({ scope: "local" });
  redirect("/login");
}

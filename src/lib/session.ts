import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { admin, must } from "./supabase/admin";
import { userDb } from "./supabase/server";

const RANK = { member: 0, admin: 1, owner: 2 } as const;
export type Role = keyof typeof RANK;
export const AGENCY_COOKIE = "agency";

export const getUser = cache(async () => (await (await userDb()).auth.getUser()).data.user);

/** Attaches memberships and portal access that were created for this email before the person logged in. */
export async function linkAccess(user: { id: string; email?: string; email_confirmed_at?: string }) {
  if (!user.email || !user.email_confirmed_at) return;
  const email = user.email.toLowerCase(), db = admin();
  await db.from("members").update({ user_id: user.id }).eq("email", email).is("user_id", null);
  await db.from("client_users").update({ user_id: user.id }).eq("email", email).is("user_id", null);
}

/** The signed-in agency member, or null. */
export const getMember = cache(async () => {
  const user = await getUser();
  if (!user) return null;
  const rows = must(await admin().from("members").select("id,role,name,email,agency_id,agencies(id,name,slug,logo_path)").eq("user_id", user.id).order("created_at"));
  if (!rows.length) return null;
  const wanted = (await cookies()).get(AGENCY_COOKIE)?.value;
  const m = rows.find((r) => r.agency_id === wanted) ?? rows[0];
  const role = m.role as Role;
  return { id: m.id, userId: user.id, name: m.name || m.email, email: m.email, role, agencyId: m.agency_id, agency: m.agencies!,
    isAdmin: RANK[role] >= 1, all: rows.map((r) => ({ id: r.agency_id, name: r.agencies!.name, logo_path: r.agencies!.logo_path })) };
});
export type Member = NonNullable<Awaited<ReturnType<typeof getMember>>>;

/** For pages: sends people without access somewhere useful. */
export async function requireMember(min: Role = "member"): Promise<Member> {
  const m = await getMember();
  if (!m) redirect((await getUser()) ? "/start" : "/login");
  if (RANK[m.role] < RANK[min]) redirect("/");
  return m;
}

/** For server actions: throws instead of redirecting. */
export async function assertMember(min: Role = "member"): Promise<Member> {
  const m = await getMember();
  if (!m || RANK[m.role] < RANK[min]) throw new Error("You don't have access to do this.");
  return m;
}

/** The client-portal user for this client. Agency members can preview the portal but not approve. */
export async function portalAccess(clientId: string) {
  const user = await getUser();
  if (!user || !/^[0-9a-f-]{36}$/i.test(clientId)) return null;
  const db = admin();
  const { data: client } = await db.from("clients").select("id,name,color,contact_name,email,posts_per_month,agency_id,max_revisions,logo_path,agencies(name,sender_email,reply_to,logo_path)").eq("id", clientId).maybeSingle();
  if (!client) return null;
  const { data: cu } = await db.from("client_users").select("email").eq("client_id", clientId).eq("user_id", user.id).maybeSingle();
  if (cu) return { client, email: cu.email, preview: false };
  const { data: m } = await db.from("members").select("id").eq("agency_id", client.agency_id).eq("user_id", user.id).maybeSingle();
  return m ? { client, email: user.email ?? "", preview: true } : null;
}

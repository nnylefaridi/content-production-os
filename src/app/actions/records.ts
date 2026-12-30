"use server";

import { revalidatePath } from "next/cache";
import { kick } from "@/lib/automation/kick";
import { entities, entity, parseField, type EntityKey } from "@/lib/entities";
import { assertMember } from "@/lib/session";
import { admin } from "@/lib/supabase/admin";
import { userDb } from "@/lib/supabase/server";

export type Result<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };

const fail = (e: unknown): { ok: false; error: string } => ({ ok: false, error: e instanceof Error ? e.message : "Something went wrong." });
const dbError = (m: string) => new Error(/row-level security|permission denied/.test(m) ? "You don't have access to do this." : /foreign key/.test(m) ? "This record is linked to something else." : m);

function checked(key: EntityKey) {
  if (!Object.hasOwn(entities, key)) throw new Error("Unknown record type.");
  return entity(key);
}
// Table names come from the fixed list above; row-level security decides what this user may touch.
const table = async (name: string) => (await userDb()).from(name as "sops");

export async function updateField(key: EntityKey, id: string, fieldKey: string, value: unknown): Promise<Result> {
  try {
    const e = checked(key);
    const m = await assertMember(e.adminOnly || e.adminWrite ? "admin" : "member");
    const field = e.fields.find((x) => x.key === fieldKey);
    if (!field || field.readonly) throw new Error("This field can't be edited.");
    const parsed = parseField(field, value);
    let patch: Record<string, unknown> = { [fieldKey]: parsed };
    if (key === "packages" && (fieldKey === "upfront_percent" || fieldKey === "remainder_day")) {
      const { data: cur } = await (await userDb()).from("packages").select("upfront_percent,remainder_day").eq("id", id).single();
      const pct = fieldKey === "upfront_percent" ? Number(parsed) : (cur?.upfront_percent ?? 100);
      const day = fieldKey === "remainder_day" ? (parsed as number | null) : (cur?.remainder_day ?? null);
      if (pct < 100 && !day) throw new Error("Set the day of the month for the remainder.");
      if (pct >= 100) patch = { ...patch, remainder_day: null };
    }
    if (key === "clients" && fieldKey === "package_id" && parsed) {
      const { data: p } = await (await userDb()).from("packages").select("*").eq("id", parsed as string).single();
      if (!p) throw new Error("Unknown package.");
      patch = { ...patch, monthly_retainer_cents: p.monthly_retainer_cents, posts_per_month: p.posts_per_month, max_revisions: p.max_revisions, platforms_count: p.platforms_count };
    }
    const { data, error } = await (await table(e.table)).update(patch as never).eq("id", id).eq("agency_id", m.agencyId).select("id");
    if (error) throw dbError(error.message);
    if (!data.length) throw new Error("This record no longer exists.");
    await kick();
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) { return fail(e); }
}

export async function createRecord(key: EntityKey, defaults: Record<string, unknown> = {}): Promise<Result<string>> {
  try {
    const e = checked(key);
    const m = await assertMember(e.adminOnly || e.adminWrite ? "admin" : "member");
    if (!e.create) throw new Error("This can't be created by hand.");
    const row: Record<string, unknown> = { agency_id: m.agencyId };
    for (const [k, v] of Object.entries(defaults)) {
      const field = e.fields.find((x) => x.key === k && !x.readonly);
      if (field) row[k] = parseField(field, v);
    }
    if (key === "packages") {
      const pct = Number(row.upfront_percent ?? 100), day = row.remainder_day as number | null | undefined;
      if (pct < 100 && !day) throw new Error("Set the day of the month for the remainder.");
      if (pct >= 100) row.remainder_day = null;
    }
    const { data, error } = await (await table(e.table)).insert(row as never).select("id").single();
    if (error) throw dbError(error.message);
    await kick();
    revalidatePath("/", "layout");
    return { ok: true, data: data.id };
  } catch (e) { return fail(e); }
}

export async function deleteRecord(key: EntityKey, id: string): Promise<Result> {
  try {
    const e = checked(key);
    const m = await assertMember(e.adminOnly || e.adminWrite || key === "clients" ? "admin" : "member");
    if (!e.remove) throw new Error("This can't be deleted.");
    if (key === "clients") {
      const db = admin();
      for (const t of ["contracts", "invoices"] as const) {
        const { count, error } = await db.from(t).select("id", { count: "exact", head: true }).eq("agency_id", m.agencyId).eq("client_id", id);
        if (error || count) throw new Error("This client has contracts or invoices, so it can't be deleted. Set the status to Lost or Inactive instead.");
      }
    }
    if (key === "content") {
      const { data: files } = await admin().from("files").select("path,cover_path").eq("agency_id", m.agencyId).eq("content_id", id);
      if (files?.length) await admin().storage.from("files").remove(files.flatMap((x) => [x.path, ...(x.cover_path ? [x.cover_path] : [])]));
    }
    const { error } = await (await table(e.table)).delete().eq("id", id).eq("agency_id", m.agencyId);
    if (error) throw dbError(error.message);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) { return fail(e); }
}

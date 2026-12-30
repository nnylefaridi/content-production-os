"use client";

import { useEffect, useState } from "react";

export type ClientOption = { id: string; name: string; stage: string; contact_name: string | null; email: string | null; legal_name: string | null; billing_email: string | null; country: string | null; start_date: string | null; billing_day: number | null; package_id: string | null; monthly_retainer_cents: number | null; posts_per_month: number | null; max_revisions: number | null; platforms_count: number | null };
export type PackageOption = { id: string; name: string; monthly_retainer_cents: number; posts_per_month: number; max_revisions: number; platforms_count: number; upfront_percent: number; remainder_day: number | null };
export type Options = { me: string; isAdmin: boolean; clients: ClientOption[]; members: { id: string; name: string }[]; packages: PackageOption[]; open: { id: string; client_id: string }[]; missing: string[]; agency: { name: string; terms: number; template: string } };

/** Loads what a pop-up offers, fresh, each time it opens. */
export function useOptions(open: boolean) {
  const [state, set] = useState<{ data?: Options; error?: boolean }>({});
  useEffect(() => {
    if (!open) return;
    let on = true;
    fetch("/api/options").then((r) => (r.ok ? r.json() : Promise.reject())).then((data: Options) => { if (on) set({ data }); }, () => { if (on) set({ error: true }); });
    return () => { on = false; set({}); };
  }, [open]);
  return state;
}

import { isoDay } from "../format";
import { issueDueInstallments } from "../installments";
import { Permanent } from "../integrations";
import { admin, must, type Row } from "../supabase/admin";
import { handlers } from "./handlers";

const MAX_ATTEMPTS = 8;

/** Runs every step for one event. Finished steps are remembered, so a retry repeats only the failed ones. */
export async function processEvent(e: Row<"events">) {
  const db = admin();
  const done = new Set(must(await db.from("event_runs").select("handler").eq("event_id", e.id)).map((r) => r.handler));
  const errors: string[] = [];
  let retry = false;
  for (const h of handlers) {
    if (done.has(h.name) || (h.on !== "*" && !h.on.includes(e.type))) continue;
    try {
      const result = await h.run(e);
      must(await db.from("event_runs").insert({ event_id: e.id, handler: h.name, result: result || null }).select("handler"));
    } catch (err) {
      errors.push(`${h.name}: ${err instanceof Error ? err.message : String(err)}`);
      if (!(err instanceof Permanent)) retry = true;
    }
  }
  const again = errors.length > 0 && retry && e.attempts < MAX_ATTEMPTS;
  must(await db.from("events").update({
    status: again ? "pending" : errors.length ? "failed" : "done", error: errors.join("\n") || null, locked_until: null,
    next_attempt_at: new Date(Date.now() + 15_000 * 2 ** (e.attempts - 1)).toISOString(), processed_at: again ? null : new Date().toISOString(),
  }).eq("id", e.id).select("id"));
  return errors;
}

/** Works through everything that's due. Handlers can create new events, so it loops until the queue is empty. */
export async function processPending() {
  let n = 0;
  for (;;) {
    const r = await admin().rpc("claim_events", { batch: 5 });
    if (r.error) throw new Error(r.error.message);
    if (!r.data.length) return n;
    for (const e of r.data) { await processEvent(e); n++; }
  }
}

export async function markOverdue() {
  const r = await admin().from("invoices").update({ status: "Overdue" }).eq("status", "Sent").lt("due_on", isoDay());
  if (r.error) throw new Error(r.error.message);
}

/** Hourly with overdue marking: issue any split invoices whose day has arrived, then the worker sends them. */
export async function runDailyBilling() {
  await markOverdue();
  return issueDueInstallments();
}

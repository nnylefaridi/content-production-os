import { depositOn, installmentName, isSplit, monthIndex, payPlan, periodOn, remainderOn, splitRetainer, addMonths } from "./billing";
import { isoDay } from "./format";
import { admin, must } from "./supabase/admin";
import type { Terms } from "./contract-text";

const LIVE = ["Contract Signed", "Invoice Sent", "Paid - Onboarding", "Closed - Active Client"];

type Signed = {
  id: string; agency_id: string; client_id: string; monthly_retainer_cents: number; signed_at: string | null; terms: unknown;
  clients: { id: string; name: string; legal_name: string | null; email: string | null; billing_email: string | null; billing_day: number | null; stage: string; invoice_paid_at: string | null } | null;
};

/** Creates any split invoices that are due today. Safe to run twice: a unique index blocks a second copy. */
export async function issueDueInstallments(today = isoDay()) {
  const db = admin();
  const rows = must(await db.from("contracts").select("id,agency_id,client_id,monthly_retainer_cents,signed_at,terms,clients(id,name,legal_name,email,billing_email,billing_day,stage,invoice_paid_at)").eq("status", "Signed")) as unknown as Signed[];
  let n = 0;
  for (const c of rows) {
    const client = c.clients;
    if (!client || !LIVE.includes(client.stage) || !c.signed_at) continue;
    const plan = payPlan(c.terms);
    if (!isSplit(plan) || !plan.remainder_day) continue;
    const signedOn = c.signed_at.slice(0, 10);
    const amounts = splitRetainer(c.monthly_retainer_cents, plan.upfront_percent);
    const pkg = (c.terms as Terms | null)?.package || "Retainer";
    const firstPeriod = periodOn(signedOn), lastPeriod = periodOn(today);
    for (let period = firstPeriod; period <= lastPeriod; period = addMonths(period, 1)) {
      const month = monthIndex(signedOn, period);
      if (month > 1 && !client.invoice_paid_at) break;
      const billingDay = (c.terms as Terms | null)?.billing_day ?? client.billing_day;
      if (month > 1 && depositOn(month, signedOn, billingDay, period) <= today)
        n += await insertInstallment(c, client, { kind: "recurring", installment: 1, period, amount: amounts.upfront, name: installmentName(pkg, month, 1, 2) });
      if (remainderOn(month, signedOn, plan.remainder_day, period) <= today)
        n += await insertInstallment(c, client, { kind: month === 1 ? "installment" : "recurring", installment: 2, period, amount: amounts.remainder, name: installmentName(pkg, month, 2, 2) });
    }
  }
  return n;
}

async function insertInstallment(
  c: Signed,
  client: NonNullable<Signed["clients"]>,
  inv: { kind: string; installment: number; period: string; amount: number; name: string },
) {
  if (inv.amount <= 0) return 0;
  const r = await admin().from("invoices").insert({
    agency_id: c.agency_id, client_id: c.client_id, contract_id: c.id, kind: inv.kind, amount_cents: inv.amount,
    name: inv.name, email: client.billing_email || client.email, installment: inv.installment, period_on: inv.period,
  });
  if (r.error?.code === "23505") return 0;
  if (r.error) throw new Error(r.error.message);
  return 1;
}

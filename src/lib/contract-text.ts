import { isSplit, payPlan, paymentCopy } from "./billing";
import { day, money } from "./format";

export type Terms = {
  agency: string; client: string; legal_name: string; country: string; package: string; monthly_retainer_cents: number;
  posts_per_month: number; max_revisions: number; platforms_count: number; start_date: string; billing_day: number | null; payment_terms_days: number;
  upfront_percent?: number; remainder_day?: number | null;
};

export const DEFAULT_TEMPLATE = `This Retainer Agreement is between {{agency}} ("Agency") and {{legal_name}}, {{country}} ("Client"). It starts on {{start_date}}.

# 1. Services
The Agency will produce social content for the Client under the {{package}} package: {{posts_per_month}} posts per month for up to {{platforms_count}} platforms.

# 2. Revisions
Each piece of content includes up to {{max_revisions}} rounds of revisions. Further rounds may be quoted separately.

# 3. Fees and payment
The Client will pay {{monthly_retainer}} per month. {{payment_schedule}} Later months are invoiced {{billing_schedule}}. Invoices are due within {{payment_terms_days}} days.

# 4. Client responsibilities
The Client will complete the onboarding form, provide brand assets and account access, and review content within 5 working days.

# 5. Ownership
Once the related invoice is paid, the Client owns the final delivered content. The Agency may show published work in its portfolio.

# 6. Confidentiality
Each party will keep the other's non-public information confidential.

# 7. Term and termination
This agreement continues month to month. Either party may end it with 30 days' written notice. Fees for work already delivered remain due.`;

export function fillTemplate(template: string, t: Terms) {
  const vars: Record<string, string> = {
    ...Object.fromEntries(Object.entries(t).map(([k, v]) => [k, String(v ?? "")])),
    monthly_retainer: money(t.monthly_retainer_cents), start_date: day(t.start_date),
    billing_schedule: isSplit(payPlan(t))
      ? `in two parts: the deposit ${t.billing_day ? `on day ${t.billing_day}` : "at the start of each month"}, and the remainder on day ${payPlan(t).remainder_day}`
      : t.billing_day ? `on day ${t.billing_day} of each month` : "monthly from the first payment",
    amount_due_now: paymentCopy(t.monthly_retainer_cents, payPlan(t), money).due_now,
    remainder_amount: paymentCopy(t.monthly_retainer_cents, payPlan(t), money).remainder,
    remainder_day: payPlan(t).remainder_day ? String(payPlan(t).remainder_day) : "",
    payment_schedule: paymentCopy(t.monthly_retainer_cents, payPlan(t), money).schedule,
  };
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (all, k) => vars[k] ?? all);
}

/** The whole agreement: the template with its blanks filled, plus what was added for this client. */
export const contractText = (template: string | null | undefined, t: Terms, extra?: string | null) => {
  const plan = payPlan(t), copy = paymentCopy(t.monthly_retainer_cents, plan, money);
  let text = fillTemplate(template || DEFAULT_TEMPLATE, t);
  if (isSplit(plan) && !text.includes(copy.due_now)) text += `\n\n# Payment schedule\n${copy.schedule}`;
  return text + (extra?.trim() ? `\n\n# Additional terms\n${extra.trim()}` : "");
};

/** Split a monthly retainer into the amount due up front and the remainder. Remainder takes leftover cents. */
export function splitRetainer(totalCents: number, upfrontPercent: number) {
  const pct = clampPercent(upfrontPercent);
  const upfront = Math.round((totalCents * pct) / 100);
  return { upfront, remainder: totalCents - upfront, parts: pct >= 100 || totalCents - upfront <= 0 ? 1 : 2 };
}

export const clampPercent = (n: number) => Math.min(100, Math.max(1, Math.round(n)));

export type PayPlan = { upfront_percent: number; remainder_day: number | null };

/** Frozen contract terms win. Missing fields mean 100% up front, so old contracts keep today's behaviour. */
export function payPlan(terms: unknown): PayPlan {
  const t = (terms ?? {}) as { upfront_percent?: unknown; remainder_day?: unknown };
  const pct = typeof t.upfront_percent === "number" ? clampPercent(t.upfront_percent) : 100;
  const day = typeof t.remainder_day === "number" && t.remainder_day >= 1 && t.remainder_day <= 28 ? t.remainder_day : null;
  return { upfront_percent: pct, remainder_day: pct < 100 ? day : null };
}

export const isSplit = (plan: PayPlan) => plan.upfront_percent < 100 && plan.remainder_day != null;

export const periodOn = (day: string) => `${day.slice(0, 7)}-01`;

export function addMonths(period: string, n: number) {
  const d = new Date(`${period.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
}

export function monthIndex(signedOn: string, period: string) {
  const a = signedOn.slice(0, 7), b = period.slice(0, 7);
  return (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + (Number(b.slice(5, 7)) - Number(a.slice(5, 7))) + 1;
}

const ymd = (period: string, day: number) => `${period.slice(0, 7)}-${String(day).padStart(2, "0")}`;

/** Day the deposit (or the only invoice) of this billing month goes out. */
export function depositOn(month: number, signedOn: string, billingDay: number | null, period: string) {
  if (month === 1) return signedOn;
  return ymd(period, billingDay && billingDay >= 1 && billingDay <= 28 ? billingDay : 1);
}

/** Day the remainder of this billing month goes out. If month 1's day has already passed, it is due on the sign date. */
export function remainderOn(month: number, signedOn: string, remainderDay: number, period: string) {
  const due = ymd(period, remainderDay);
  return month === 1 && due < signedOn ? signedOn : due;
}

export function installmentName(pkg: string, month: number, part: 1 | 2, of: 1 | 2) {
  if (of === 1) return month === 1 ? `First month · ${pkg}` : `${pkg} - Month ${month}`;
  return part === 1 ? `${pkg} - Month ${month} (1 of 2, deposit)` : `${pkg} - Month ${month} (2 of 2)`;
}

export function paymentCopy(totalCents: number, plan: PayPlan, money: (cents: number) => string) {
  const { upfront, remainder, parts } = splitRetainer(totalCents, plan.upfront_percent);
  if (parts === 1 || !plan.remainder_day) return { due_now: money(totalCents), remainder: "", schedule: `The first month is invoiced when this agreement is signed, and work starts once it is paid.` };
  return {
    due_now: money(upfront),
    remainder: money(remainder),
    schedule: `${plan.upfront_percent}% (${money(upfront)}) is invoiced when this agreement is signed, and work starts once that deposit is paid. The remaining ${money(remainder)} is invoiced on day ${plan.remainder_day} of that billing month. The same split applies every later month: the deposit at the start of the cycle, and the remainder on day ${plan.remainder_day}.`,
  };
}

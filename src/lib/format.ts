/** The currency every price, contract and Stripe invoice uses. */
export const CURRENCY = "CAD";
/** "$1,500.00 CAD": names the currency, for contracts and emails to clients. */
export const money = (cents: number | null | undefined) =>
  cents == null ? "" : `${(cents / 100).toLocaleString("en-CA", { style: "currency", currency: CURRENCY })} ${CURRENCY}`;
export const shortMoney = (cents: number) =>
  Math.abs(cents) >= 100_000 ? `$${(cents / 100_000).toFixed(1).replace(/\.0$/, "")}K` : `$${Math.round(cents / 100)}`;
/** Date-only strings are calendar days: format them in UTC so they never shift. */
export const day = (d: string | null | undefined) =>
  !d ? "" : new Date(d.length === 10 ? `${d}T00:00:00Z` : d).toLocaleDateString("en-US",
    { month: "long", day: "numeric", year: "numeric", timeZone: d.length === 10 ? "UTC" : undefined });
export const dayTime = (d: string | null | undefined) =>
  !d ? "" : new Date(d).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
export const isoDay = (d = new Date()) => d.toISOString().slice(0, 10);
export const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50);

/** First monthly bill after the first payment: the chosen billing day, at least 14 days away. */
export function firstRecurringDate(paid: Date, billingDay: number | null): Date {
  const wanted = billingDay ?? Math.min(paid.getUTCDate(), 28);
  const min = billingDay ? 14 : 27;
  for (let m = 0; m < 4; m++) {
    const d = new Date(Date.UTC(paid.getUTCFullYear(), paid.getUTCMonth() + m, wanted, 12));
    if ((d.getTime() - paid.getTime()) / 86400_000 >= min) return d;
  }
  throw new Error("unreachable");
}

const utc = (d: string, o: Intl.DateTimeFormatOptions) => new Date(d.length === 10 ? `${d}T00:00:00Z` : d).toLocaleDateString("en-US", { ...o, timeZone: "UTC" });
/** "Jan 12" */
export const shortDay = (d: string | null | undefined) => (d ? utc(d, { month: "short", day: "numeric" }) : "");
/** "Tue, Jan 12" */
export const weekDay = (d: string | null | undefined) => (d ? utc(d, { weekday: "short", month: "short", day: "numeric" }) : "");
export const monthName = (m: string, o: Intl.DateTimeFormatOptions = { month: "long" }) => utc(`${m.slice(0, 7)}-01`, o);
export const plainMoney = (cents: number | null | undefined) => (cents == null ? "" : `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 })}`);
export const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
export const compact = (n: number) => (n >= 10_000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : String(n));
/** Whole days from today to `d`; negative when it has passed. */
export const daysTo = (d: string) => Math.round((Date.parse(d.slice(0, 10)) - Date.parse(isoDay())) / 86400_000);
export const ago = (d: string) => { const n = -daysTo(d); return n <= 0 ? "today" : n === 1 ? "yesterday" : `${n} days ago`; };
export const dueIn = (d: string) => { const n = daysTo(d); return n < 0 ? `Late, ${shortDay(d)}` : n === 0 ? "Today" : n === 1 ? "Tomorrow" : n < 7 ? utc(d, { weekday: "long" }) : shortDay(d); };
/** dueIn for the middle of a sentence: weekdays and months keep their capital. */
export const dueBy = (d: string) => dueIn(d).replace(/^(Late|Today|Tomorrow)/, (w) => w.toLowerCase());
export const addDays = (n: number) => isoDay(new Date(Date.now() + n * 86400_000));
/** The last `n` months as YYYY-MM, oldest first. */
export const lastMonths = (n: number) => { const d = new Date(); return Array.from({ length: n }, (_, i) => isoDay(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - n + 1 + i, 1))).slice(0, 7)); };

/** "BRI-005" from "BRI-005 · Brightwave Studio": the client is already on screen. */
export const invoiceNo = (name: unknown) => String(name ?? "").split(" · ")[0];

import { describe, expect, it } from "vitest";
import { issueDueInstallments } from "@/lib/installments";
import { must } from "@/lib/supabase/admin";
import { db, fire, makeAgency, makeClient, makeContract, reload } from "./helpers";

const premiumTerms = (over: Record<string, unknown> = {}) => ({
  agency: "Test Agency", client: "Acme Studio", legal_name: "Acme Studio LLC", country: "Canada", package: "Premium (Most popular)",
  monthly_retainer_cents: 200_000, posts_per_month: 20, max_revisions: 2, platforms_count: 3, start_date: "2027-01-04", billing_day: 1, payment_terms_days: 7,
  upfront_percent: 50, remainder_day: 15, ...over,
});

describe("split invoicing", () => {
  it("creates a deposit for half the retainer, once", async () => {
    const a = await makeAgency(), c = await makeClient(a, { monthly_retainer_cents: 200_000, stage: "Contract Signed" });
    const k = await makeContract(c, { status: "Signed", signed_at: "2027-01-04T12:00:00Z", monthly_retainer_cents: 200_000, terms: premiumTerms() });
    await fire(a.id, "contract.signed", c.id, k.id); await fire(a.id, "contract.signed", c.id, k.id);
    const inv = must(await db.from("invoices").select("*").eq("client_id", c.id));
    expect(inv).toHaveLength(1);
    expect(inv[0]).toMatchObject({ kind: "first", amount_cents: 100_000, installment: 1, name: "Premium (Most popular) - Month 1 (1 of 2, deposit)" });
  });

  it("leaves a 100% contract on the old full-amount first invoice", async () => {
    const a = await makeAgency(), c = await makeClient(a), k = await makeContract(c, { status: "Signed" });
    await fire(a.id, "contract.signed", c.id, k.id);
    const inv = must(await db.from("invoices").select("kind,amount_cents,installment,name").eq("client_id", c.id));
    expect(inv).toEqual([{ kind: "first", amount_cents: 550_000, installment: null, name: "First month · Acme Studio LLC" }]);
  });

  it("issues the remainder on day 15 and does not double-invoice on a second run", async () => {
    const a = await makeAgency(), c = await makeClient(a, { monthly_retainer_cents: 200_000, stage: "Invoice Sent" });
    const k = await makeContract(c, { status: "Signed", signed_at: "2027-01-04T12:00:00Z", monthly_retainer_cents: 200_000, terms: premiumTerms() });
    await fire(a.id, "contract.signed", c.id, k.id);
    await issueDueInstallments("2027-01-14");
    expect(must(await db.from("invoices").select("id").eq("client_id", c.id))).toHaveLength(1);
    await issueDueInstallments("2027-01-15");
    await issueDueInstallments("2027-01-15");
    const inv = must(await db.from("invoices").select("kind,amount_cents,installment,name,period_on").eq("client_id", c.id).order("installment"));
    expect(inv).toEqual([
      { kind: "first", amount_cents: 100_000, installment: 1, name: "Premium (Most popular) - Month 1 (1 of 2, deposit)", period_on: "2027-01-01" },
      { kind: "installment", amount_cents: 100_000, installment: 2, name: "Premium (Most popular) - Month 1 (2 of 2)", period_on: "2027-01-01" },
    ]);
  });

  it("issues the remainder on the sign date when that date is after day 15", async () => {
    const a = await makeAgency(), c = await makeClient(a, { monthly_retainer_cents: 200_000, stage: "Contract Signed" });
    const k = await makeContract(c, { status: "Signed", signed_at: "2027-01-20T12:00:00Z", monthly_retainer_cents: 200_000, terms: premiumTerms() });
    await fire(a.id, "contract.signed", c.id, k.id);
    await issueDueInstallments("2027-01-20");
    expect(must(await db.from("invoices").select("installment,amount_cents").eq("contract_id", k.id).eq("installment", 2))).toEqual([{ installment: 2, amount_cents: 100_000 }]);
  });

  it("does not start later months until the deposit is paid, then bills both halves", async () => {
    const a = await makeAgency(), c = await makeClient(a, { monthly_retainer_cents: 200_000, stage: "Invoice Sent" });
    const k = await makeContract(c, { status: "Signed", signed_at: "2027-01-04T12:00:00Z", monthly_retainer_cents: 200_000, terms: premiumTerms() });
    await fire(a.id, "contract.signed", c.id, k.id);
    await issueDueInstallments("2027-02-15");
    expect(must(await db.from("invoices").select("id").eq("client_id", c.id))).toHaveLength(2); // month 1 only
    must(await db.from("clients").update({ invoice_paid_at: "2027-01-05T12:00:00Z", stage: "Closed - Active Client" }).eq("id", c.id).select("id"));
    await issueDueInstallments("2027-02-01");
    expect(must(await db.from("invoices").select("id").eq("client_id", c.id).eq("period_on", "2027-02-01"))).toHaveLength(1);
    await issueDueInstallments("2027-02-15");
    await issueDueInstallments("2027-02-16");
    const feb = must(await db.from("invoices").select("kind,amount_cents,installment,name").eq("client_id", c.id).eq("period_on", "2027-02-01").order("installment"));
    expect(feb).toEqual([
      { kind: "recurring", amount_cents: 100_000, installment: 1, name: "Premium (Most popular) - Month 2 (1 of 2, deposit)" },
      { kind: "recurring", amount_cents: 100_000, installment: 2, name: "Premium (Most popular) - Month 2 (2 of 2)" },
    ]);
  });

  it("rounds odd cent amounts across the two invoices", async () => {
    const a = await makeAgency(), c = await makeClient(a, { monthly_retainer_cents: 1001, stage: "Contract Signed" });
    const k = await makeContract(c, { status: "Signed", signed_at: "2027-01-04T12:00:00Z", monthly_retainer_cents: 1001, terms: premiumTerms({ monthly_retainer_cents: 1001 }) });
    await fire(a.id, "contract.signed", c.id, k.id);
    await issueDueInstallments("2027-01-15");
    expect(must(await db.from("invoices").select("amount_cents").eq("client_id", c.id).order("installment")).map((i) => i.amount_cents)).toEqual([501, 500]);
  });

  it("does not bill inactive clients, and skips Stripe subscriptions for split packages", async () => {
    const a = await makeAgency(), c = await makeClient(a, { monthly_retainer_cents: 200_000, stage: "Inactive", invoice_paid_at: "2027-01-05T12:00:00Z" });
    await makeContract(c, { status: "Signed", signed_at: "2027-01-04T12:00:00Z", monthly_retainer_cents: 200_000, terms: premiumTerms() });
    await issueDueInstallments("2027-02-15");
    expect(must(await db.from("invoices").select("id").eq("client_id", c.id))).toHaveLength(0);
    const live = await makeClient(a, { monthly_retainer_cents: 200_000, stage: "Invoice Sent" });
    const k = await makeContract(live, { status: "Signed", signed_at: "2027-01-04T12:00:00Z", monthly_retainer_cents: 200_000, terms: premiumTerms() });
    await fire(a.id, "contract.signed", live.id, k.id);
    const first = must(await db.from("invoices").select("*").eq("client_id", live.id).single());
    must(await db.from("invoices").update({ status: "Paid", provider: "stripe", paid_at: "2027-01-05T12:00:00Z" }).eq("id", first.id).select("id"));
    const r = await fire(a.id, "invoice.paid", live.id, first.id);
    expect(r.runs["Start monthly billing"]).toMatch(/Split installments/);
    expect((await reload("clients", live.id)).stripe_schedule_id).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { depositOn, installmentName, isSplit, monthIndex, payPlan, paymentCopy, remainderOn, splitRetainer } from "@/lib/billing";
import { contractText, DEFAULT_TEMPLATE } from "@/lib/contract-text";
import { money } from "@/lib/format";

describe("split amounts", () => {
  it("keeps a 100% package as one invoice", () => {
    expect(splitRetainer(150_000, 100)).toEqual({ upfront: 150_000, remainder: 0, parts: 1 });
  });
  it("splits Premium 50/50", () => {
    expect(splitRetainer(200_000, 50)).toEqual({ upfront: 100_000, remainder: 100_000, parts: 2 });
  });
  it("rounds the deposit and puts leftover cents on the remainder", () => {
    expect(splitRetainer(1001, 50)).toEqual({ upfront: 501, remainder: 500, parts: 2 });
    expect(splitRetainer(999, 33)).toEqual({ upfront: 330, remainder: 669, parts: 2 });
    expect(splitRetainer(1, 50)).toEqual({ upfront: 1, remainder: 0, parts: 1 });
  });
});

describe("schedule dates", () => {
  it("invoices the deposit on the sign date and the remainder on day 15", () => {
    expect(depositOn(1, "2027-01-04", 1, "2027-01-01")).toBe("2027-01-04");
    expect(remainderOn(1, "2027-01-04", 15, "2027-01-01")).toBe("2027-01-15");
  });
  it("issues the remainder immediately when the contract is signed after day 15", () => {
    expect(remainderOn(1, "2027-01-20", 15, "2027-01-01")).toBe("2027-01-20");
  });
  it("starts later cycles on day 1 unless a billing day is set", () => {
    expect(monthIndex("2027-01-04", "2027-02-01")).toBe(2);
    expect(depositOn(2, "2027-01-04", null, "2027-02-01")).toBe("2027-02-01");
    expect(depositOn(2, "2027-01-04", 8, "2027-02-01")).toBe("2027-02-08");
    expect(remainderOn(2, "2027-01-04", 15, "2027-02-01")).toBe("2027-02-15");
  });
});

describe("names and copy", () => {
  it("labels each installment", () => {
    expect(installmentName("Premium", 1, 1, 2)).toBe("Premium - Month 1 (1 of 2, deposit)");
    expect(installmentName("Premium", 1, 2, 2)).toBe("Premium - Month 1 (2 of 2)");
  });
  it("treats missing contract fields as 100% up front", () => {
    expect(payPlan({})).toEqual({ upfront_percent: 100, remainder_day: null });
    expect(isSplit(payPlan({}))).toBe(false);
  });
  it("puts the deposit amount in the default agreement", () => {
    const text = contractText(DEFAULT_TEMPLATE, {
      agency: "Nyle", client: "Acme", legal_name: "Acme LLC", country: "Canada", package: "Premium (Most popular)",
      monthly_retainer_cents: 200_000, posts_per_month: 20, max_revisions: 2, platforms_count: 3,
      start_date: "2027-01-04", billing_day: 1, payment_terms_days: 7, upfront_percent: 50, remainder_day: 15,
    });
    expect(text).toContain(money(100_000));
    expect(text).toContain("day 15");
    expect(text).toContain("in two parts");
    expect(text).not.toMatch(/The first month is invoiced when this agreement is signed, and work starts once it is paid/);
  });
  it("still describes a 100% package as due on signature", () => {
    expect(paymentCopy(150_000, { upfront_percent: 100, remainder_day: null }, money).schedule).toMatch(/first month is invoiced/);
  });
});

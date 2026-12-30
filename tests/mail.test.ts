import { afterEach, describe, expect, it } from "vitest";
import { createElement } from "react";
import { replyToAddress, sendMail } from "@/lib/mail";
import { ConfirmEmail } from "@/lib/emails";
import { db, makeAgency } from "./helpers";

const MAIL = `${process.env.MAIL_URL ?? "http://127.0.0.1:54324"}/api/v1`;
const saved = process.env.EMAIL_REPLY_TO;
afterEach(() => { if (saved === undefined) delete process.env.EMAIL_REPLY_TO; else process.env.EMAIL_REPLY_TO = saved; });

async function inbox(to: string) {
  for (let i = 0; i < 20; i++) {
    const list = await (await fetch(`${MAIL}/search?query=${encodeURIComponent(`to:${to}`)}`)).json();
    const m = list.messages?.[0];
    if (m) return (await fetch(`${MAIL}/message/${m.ID}`)).json();
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`No email for ${to}`);
}

describe("reply-to", () => {
  it("prefers the workspace address, then EMAIL_REPLY_TO, and otherwise stays unset", () => {
    delete process.env.EMAIL_REPLY_TO;
    expect(replyToAddress()).toBeUndefined();
    expect(replyToAddress("")).toBeUndefined();
    process.env.EMAIL_REPLY_TO = "inbox@agency.example";
    expect(replyToAddress()).toBe("inbox@agency.example");
    expect(replyToAddress("owner@agency.example")).toBe("owner@agency.example");
    expect(replyToAddress("not-an-email")).toBe("inbox@agency.example");
    process.env.EMAIL_REPLY_TO = "bad";
    expect(() => replyToAddress()).toThrow(/EMAIL_REPLY_TO/);
  });

  it("puts Reply-To on SMTP mail and keeps From from EMAIL_FROM or the agency sender", async () => {
    process.env.EMAIL_REPLY_TO = "replies@agency.example";
    const to = `reply-${Date.now()}@test.example`;
    await sendMail({ kind: "confirm", to, subject: "Confirm your email", body: createElement(ConfirmEmail, { url: "https://app.example/confirm" }) });
    const plain = await inbox(to);
    expect(plain.ReplyTo?.[0]?.Address ?? plain.ReplyTo).toBeTruthy();
    const reply = Array.isArray(plain.ReplyTo) ? plain.ReplyTo[0].Address : String(plain.ReplyTo);
    expect(reply).toContain("replies@agency.example");
    expect(plain.From.Address).toBeTruthy();

    const a = await makeAgency();
    await db.from("agencies").update({ sender_name: "Nyle Faridi", reply_to: "work@agency.example" }).eq("id", a.id);
    const to2 = `reply-agency-${Date.now()}@test.example`;
    await sendMail({ agencyId: a.id, kind: "login", to: to2, subject: "Your login link", body: createElement(ConfirmEmail, { url: "https://app.example/login" }) });
    const agencyMail = await inbox(to2);
    const agencyReply = Array.isArray(agencyMail.ReplyTo) ? agencyMail.ReplyTo[0].Address : String(agencyMail.ReplyTo);
    expect(agencyReply).toContain("work@agency.example");
    expect(agencyMail.From.Name).toBe("Nyle Faridi");
  });
});

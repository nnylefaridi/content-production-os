import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { saveSecret } from "@/lib/integrations";
import { must } from "@/lib/supabase/admin";
import { db, fakeServer, fire, makeAgency, makeClient } from "./helpers";

let cancelStatus = 200, cancelBody: unknown = { status: "success" };
const fake = fakeServer(12200, (path) => {
  if (path === "/v2/me") return { json: { status: "success", data: { id: 1 } } };
  if (path.includes("/cancel")) return { status: cancelStatus, json: cancelBody };
  return { status: 404, json: { status: "error" } };
});
beforeAll(fake.start); afterAll(fake.stop);
const cancelled = () => fake.calls.filter((c) => c.path.includes("/cancel"));

const meeting = async (agencyId: string, clientId: string, over: Record<string, unknown> = {}) =>
  must(await db.from("meetings").insert({ agency_id: agencyId, client_id: clientId, name: "Discovery", starts_at: "2027-01-05T10:00:00Z", ...over }).select("*").single());

describe("calendar cleanup", () => {
  it("cancelling a Cal.com call cancels the booking, once", async () => {
    const a = await makeAgency(), c = await makeClient(a), m = await meeting(a.id, c.id, { cal_uid: "book_cancel" });
    await saveSecret(a.id, "cal", { webhookSecret: "s", apiKey: "cal_test_key" });
    fake.calls.length = 0; cancelStatus = 200; cancelBody = { status: "success" };
    const r = await fire(a.id, "meeting.cancelled", c.id, m.id);
    expect(r.errors).toEqual([]);
    expect(r.runs["Cancel the Cal.com booking"]).toBe("Cancelled in Cal.com");
    expect(cancelled()).toHaveLength(1);
    expect(cancelled()[0].path).toBe("/v2/bookings/book_cancel/cancel");
    expect(cancelled()[0].headers.authorization).toBe("Bearer cal_test_key");
    await r.again();
    expect(cancelled()).toHaveLength(1);
  });

  it("deleting a call cancels the Cal.com booking from the event payload", async () => {
    const a = await makeAgency(), c = await makeClient(a), m = await meeting(a.id, c.id, { cal_uid: "book_delete" });
    await saveSecret(a.id, "cal", { webhookSecret: "s", apiKey: "cal_test_key" });
    await db.from("agencies").update({ automations_paused: false }).eq("id", a.id);
    must(await db.from("meetings").delete().eq("id", m.id).select("id"));
    const ev = must(await db.from("events").select("*").eq("agency_id", a.id).eq("type", "meeting.deleted").single());
    expect(ev.payload).toMatchObject({ record: { cal_uid: "book_delete" } });
    expect(must(await db.from("meetings").select("id").eq("id", m.id))).toEqual([]);
    fake.calls.length = 0;
    const { processEvent } = await import("@/lib/automation/engine");
    await db.from("events").update({ status: "running", attempts: 1 }).eq("id", ev.id);
    expect(await processEvent({ ...ev, status: "running", attempts: 1 })).toEqual([]);
    expect(cancelled().map((x) => x.path)).toEqual(["/v2/bookings/book_delete/cancel"]);
  });

  it("skips calls that were never booked through Cal.com, including older rows", async () => {
    const a = await makeAgency(), c = await makeClient(a), m = await meeting(a.id, c.id);
    await saveSecret(a.id, "cal", { webhookSecret: "s", apiKey: "cal_test_key" });
    fake.calls.length = 0;
    const r = await fire(a.id, "meeting.deleted", c.id, m.id);
    expect(r.errors).toEqual([]);
    expect(r.runs["Cancel the Cal.com booking"]).toBe("Skipped: this call was not booked through Cal.com");
    expect(cancelled()).toHaveLength(0);
  });

  it("treats a booking that is already gone as done", async () => {
    const a = await makeAgency(), c = await makeClient(a), m = await meeting(a.id, c.id, { cal_uid: "book_gone" });
    await saveSecret(a.id, "cal", { webhookSecret: "s", apiKey: "cal_test_key" });
    fake.calls.length = 0; cancelStatus = 404; cancelBody = { status: "error", message: "not found" };
    const r = await fire(a.id, "meeting.cancelled", c.id, m.id);
    cancelStatus = 200; cancelBody = { status: "success" };
    expect(r.errors).toEqual([]);
    expect(r.runs["Cancel the Cal.com booking"]).toBe("Already gone from Cal.com");
    expect(must(await db.from("meetings").select("id").eq("id", m.id))).toHaveLength(1);
  });

  it("logs a rejected API key and leaves the CRM meeting in place", async () => {
    const a = await makeAgency(), c = await makeClient(a), m = await meeting(a.id, c.id, { cal_uid: "book_auth", status: "Cancelled" });
    await saveSecret(a.id, "cal", { webhookSecret: "s", apiKey: "cal_test_bad" });
    fake.calls.length = 0; cancelStatus = 401; cancelBody = { status: "error" };
    const r = await fire(a.id, "meeting.cancelled", c.id, m.id);
    cancelStatus = 200;
    expect(r.event.status).toBe("failed");
    expect(r.event.error).toMatch(/Cal.com rejected the API key/);
    expect(must(await db.from("meetings").select("status").eq("id", m.id))[0].status).toBe("Cancelled");
  });

  it("still records the deletion when the client is removed with the call", async () => {
    const a = await makeAgency(), c = await makeClient(a);
    await meeting(a.id, c.id, { cal_uid: "book_cascade" });
    await db.from("agencies").update({ automations_paused: false }).eq("id", a.id);
    const del = await db.from("clients").delete().eq("id", c.id);
    expect(del.error).toBeNull();
    const ev = must(await db.from("events").select("type,payload,client_id").eq("agency_id", a.id).eq("type", "meeting.deleted"));
    expect(ev).toHaveLength(1);
    expect(ev[0].client_id).toBeNull();
    expect(ev[0].payload).toMatchObject({ record: { cal_uid: "book_cascade" } });
  });
});

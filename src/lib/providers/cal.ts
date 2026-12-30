import { Permanent } from "../integrations";
import { safeRequest } from "../safe-fetch";

// Tests point this at a local stand-in. Production talks to Cal.com.
const base = () => (process.env.CAL_TEST_API || "https://api.cal.com").replace(/\/$/, "");
const VERSION = "2026-02-25";

async function call(apiKey: string, method: string, path: string, body?: string) {
  return safeRequest(`${base()}${path}`, {
    method, body,
    headers: {
      Authorization: `Bearer ${apiKey}`, "cal-api-version": VERSION,
      ...(body ? { "Content-Type": "application/json", "Content-Length": String(Buffer.byteLength(body)) } : {}),
    },
  });
}

/** Confirms the key can talk to Cal.com before it is saved. */
export async function testCalKey(apiKey: string) {
  const r = await call(apiKey, "GET", "/v2/me");
  if (r.status === 401 || r.status === 403) throw new Error("Cal.com rejected that API key.");
  if (r.status >= 300) throw new Error(`Cal.com answered ${r.status} when checking the API key.`);
}

const gone = (status: number, text: string) =>
  status === 404 || status === 410 || ((status === 400 || status === 409) && /cancel+ed|already|not found|does not exist/i.test(text));

/**
 * Cancels the booking in Cal.com. Cal.com then removes the event it put on the connected calendar,
 * including Google Calendar. Already-cancelled and missing bookings count as done.
 */
export async function cancelBooking(apiKey: string, uid: string) {
  const body = JSON.stringify({ cancellationReason: "Removed from Content OS" });
  const r = await call(apiKey, "POST", `/v2/bookings/${encodeURIComponent(uid)}/cancel`, body);
  if (r.status >= 200 && r.status < 300) return "Cancelled in Cal.com";
  if (gone(r.status, r.text)) return "Already gone from Cal.com";
  if (r.status === 401 || r.status === 403) throw new Permanent("Cal.com rejected the API key. Add a new key in Settings, then retry.");
  throw new Error(`Cal.com cancel: ${r.status} ${r.text.slice(0, 300)}`);
}

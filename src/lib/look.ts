/** How things look: client colours, and the plain words and tone for every status. Database values never change here. */
export const initials = (name: string) => name.trim().split(/[\s@.]+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";
export const PALETTE = ["#ff8b4a", "#e3bb70", "#86bf95", "#7db6ff", "#c9a2ef", "#ffa3c9", "#74d2c3", "#bfd06b", "#a9b6c6", "#f0a58f"] as const;
export const clientColor = (n: number | null | undefined) => PALETTE[(n ?? 0) % PALETTE.length];

const LABELS: Record<string, string> = {
  "Lead Captured": "New lead", "Call Booked": "Call booked", "Contract Sent": "Contract sent", "Contract Signed": "Contract signed", "Invoice Sent": "Invoice sent",
  "Paid - Onboarding": "Onboarding", "Closed - Active Client": "Active", Inactive: "Past client",
  "In Production": "Being made", Revisions: "Changes asked", "Ready for Client Review": "With client", "Client Approved": "Approved", "Static Post": "Static post",
  "Discovery Call": "Discovery call", "Onboarding Kickoff": "Onboarding kickoff", "Monthly Review": "Monthly review", Overdue: "Late", owner: "Owner", admin: "Admin", member: "Member",
  pending: "Waiting", running: "Running", done: "Done", failed: "Didn't run",
};
export const label = (v: string) => LABELS[v] ?? v;

export type Tone = "neutral" | "good" | "warn" | "alert" | "bad" | "accent" | "info";
const TONES: Record<string, Tone> = {
  "Closed - Active Client": "good", "Paid - Onboarding": "accent", "Contract Sent": "warn", "Invoice Sent": "warn", "Contract Signed": "good", Lost: "bad", "Call Booked": "info", Qualified: "good", "In Production": "info",
  Revisions: "alert", "Ready for Client Review": "warn", "Client Approved": "good", Published: "good", Declined: "bad",
  Sent: "warn", Signed: "good", Paid: "good", Overdue: "bad", Done: "good", "In progress": "info", High: "bad", done: "good", failed: "bad",
};
export const toneOf = (v: string): Tone => TONES[v] ?? "neutral";

export const EVENTS: Record<string, string> = {
  "lead.created": "New lead", "contract.viewed": "Contract opened", "client.stage_changed": "Status changed", "client.activated": "Became an active client", "meeting.booked": "Call booked", "meeting.cancelled": "Call cancelled", "meeting.deleted": "Call deleted",
  "contract.requested": "Contract prepared", "contract.sent": "Contract sent", "contract.signed": "Contract signed", "contract.declined": "Contract declined", "contract.cancelled": "Contract cancelled",
  "invoice.requested": "Invoice prepared", "invoice.sent": "Invoice sent", "invoice.paid": "Invoice paid", "invoice.overdue": "Invoice is late", "invoice.void": "Invoice voided", "onboarding.submitted": "Onboarding form filled in",
  "content.created": "Post created", "content.in_production": "Post is being made", "content.ready_for_review": "Post sent for approval", "content.changes_requested": "Client asked for changes", "content.approved": "Client approved a post",
  "content.scheduled": "Post scheduled", "content.published": "Post published", "content.declined": "Post declined",
};
export const eventName = (t: string) => EVENTS[t] ?? t;

/** The round mark in front of each status: its shape says how far along it is, its colour which status. */
export type Shape = "dotted" | "open" | "quarter" | "half" | "most" | "full" | "tick" | "alert" | "cross";
const MARKS: Record<string, [Shape, string]> = {
  "Lead Captured": ["dotted", "gray"], "Call Booked": ["quarter", "blue"], Qualified: ["half", "teal"], "Contract Sent": ["half", "amber"], "Contract Signed": ["half", "amber"], "Invoice Sent": ["most", "orange"], "Paid - Onboarding": ["full", "green"], "Closed - Active Client": ["tick", "green"], Lost: ["cross", "gray"], Inactive: ["cross", "gray"],
  Idea: ["dotted", "gray"], "In Production": ["half", "blue"], Revisions: ["alert", "orange"], "Ready for Client Review": ["quarter", "amber"], "Client Approved": ["tick", "teal"], Scheduled: ["full", "green"], Published: ["tick", "green"], Declined: ["cross", "gray"],
  waiting: ["quarter", "amber"], unpaid: ["most", "orange"], Overdue: ["alert", "red"], late: ["alert", "red"], move: ["alert", "orange"], open: ["open", "gray"], "Not started": ["open", "gray"], "In progress": ["half", "blue"], Paid: ["tick", "green"], Done: ["tick", "green"], done: ["tick", "green"], later: ["dotted", "gray"], now: ["quarter", "blue"],
};
export const markOf = (status: string): [Shape, string] => MARKS[status] ?? ["open", "gray"];
export const dotOf = (status: string) => `var(--dot-${markOf(status)[1]})`;

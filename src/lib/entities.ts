// One description of every record type. Tables, side panels, boards and validation are all built from it.
export type FieldType = "text" | "longtext" | "email" | "url" | "money" | "number" | "date" | "datetime" | "select" | "status" | "multiselect" | "checkbox" | "relation";
export type Field = {
  key: string; label: string; type: FieldType; options?: readonly string[]; relation?: "clients" | "members" | "packages" | "content_items";
  group?: string; readonly?: boolean; required?: boolean; min?: number; max?: number;
};
export type Entity = { table: string; title: string; one: string; path: string; name: string; fields: Field[]; create?: boolean; remove?: boolean; adminOnly?: boolean; adminWrite?: boolean };

export const CLIENT_STAGES = ["Lead Captured", "Call Booked", "Qualified", "Contract Sent", "Contract Signed", "Invoice Sent", "Paid - Onboarding", "Closed - Active Client", "Lost", "Inactive"] as const;
export const PIPELINE_STAGES = CLIENT_STAGES.slice(0, 8);
export const CONTENT_STATUSES = ["Idea", "In Production", "Revisions", "Ready for Client Review", "Client Approved", "Scheduled", "Published", "Declined"] as const;
export const PLATFORMS = ["Instagram", "TikTok", "LinkedIn", "YouTube", "Facebook", "X"] as const;
export const FORMATS = ["Reel", "Carousel", "Static Post", "Story", "Video", "Article"] as const;
export const SOURCES = ["Google", "Instagram", "LinkedIn", "YouTube", "Referral", "Other"] as const;
export const EVENT_TYPES = ["lead.created", "client.stage_changed", "client.activated", "meeting.booked", "meeting.cancelled", "contract.requested", "contract.sent", "contract.viewed",
  "contract.signed", "contract.declined", "contract.cancelled", "invoice.requested", "invoice.sent", "invoice.paid", "invoice.overdue", "invoice.void", "onboarding.submitted", "content.created",
  "content.in_production", "content.ready_for_review", "content.changes_requested", "content.approved", "content.scheduled", "content.published", "content.declined"] as const;

const f = (key: string, label: string, type: FieldType = "text", x: Partial<Field> = {}): Field => ({ key, label, type, ...x });
const client = f("client_id", "Client", "relation", { relation: "clients" });
const assignee = f("assignee_id", "Assigned to", "relation", { relation: "members" });

export const entities = {
  clients: {
    table: "clients", title: "Clients", one: "client", path: "/clients", name: "name", create: true, remove: true,
    fields: [
      f("name", "Client name", "text", { required: true }), f("stage", "Status", "status", { options: CLIENT_STAGES, required: true }),
      f("contact_name", "Contact name"), f("email", "Email", "email"), f("owner_id", "Owner", "relation", { relation: "members" }),
      f("source", "Source", "select", { options: SOURCES, group: "Lead info" }), f("challenge", "Biggest content challenge", "longtext", { group: "Lead info" }),
      f("notes", "Additional notes", "longtext", { group: "Lead info" }),
      f("package_id", "Package", "relation", { relation: "packages", group: "Package" }), f("monthly_retainer_cents", "Monthly retainer", "money", { group: "Package" }),
      f("posts_per_month", "Posts per month", "number", { group: "Package" }), f("max_revisions", "Max revisions", "number", { group: "Package" }),
      f("platforms_count", "Number of platforms", "number", { group: "Package" }), f("start_date", "Start date", "date", { group: "Package" }),
      f("billing_day", "Billing day", "number", { group: "Package", min: 1, max: 28 }),
      f("billing_email", "Billing email", "email", { group: "Billing" }), f("legal_name", "Legal name", "text", { group: "Billing" }),
      f("country", "Country", "text", { group: "Billing" }), f("stripe_customer_id", "Stripe customer", "text", { group: "Billing", readonly: true }),
      f("stripe_schedule_id", "Stripe schedule", "text", { group: "Billing", readonly: true }), f("slack_channel_name", "Slack channel", "text", { group: "Billing", readonly: true }),
      f("website", "Website", "text", { group: "Brand" }), f("handles", "Handles", "text", { group: "Brand" }),
      f("platforms", "Platforms", "multiselect", { options: PLATFORMS, group: "Brand" }), f("target_audience", "Audience", "longtext", { group: "Brand" }),
      f("brand_voice", "Brand voice", "longtext", { group: "Brand" }), f("content_pillars", "Topics", "longtext", { group: "Brand" }),
      f("topics_to_avoid", "Topics to avoid", "longtext", { group: "Brand" }), f("competitors", "Competitors", "longtext", { group: "Brand" }),
      f("posting_times", "Posting times", "text", { group: "Brand" }), f("assets_location", "Assets location", "text", { group: "Brand" }),
      f("more_details", "More details", "longtext", { group: "Brand" }),
      ...([["created_at", "Created"], ["first_meeting_at", "First meeting"], ["contract_sent_at", "Contract sent"], ["contract_signed_at", "Contract signed"],
        ["invoice_sent_at", "Invoice sent"], ["invoice_paid_at", "Invoice paid"], ["onboarding_sent_at", "Onboarding form sent"],
        ["onboarding_filled_at", "Onboarding form filled"], ["closed_at", "Closed"]] as const).map(([k, l]) => f(k, l, "datetime", { group: "Dates", readonly: true })),
    ],
  },
  meetings: {
    table: "meetings", title: "Meetings", one: "meeting", path: "/meetings", name: "name", create: true, remove: true,
    fields: [f("name", "Meeting name", "text", { required: true }), f("starts_at", "Date", "datetime"), client,
      f("type", "Type", "select", { options: ["Discovery Call", "Onboarding Kickoff", "Monthly Review", "Other"], required: true }),
      f("status", "Status", "status", { options: ["Scheduled", "Done", "Cancelled"], required: true }), f("call_url", "Call URL", "url"), f("notes", "Notes", "longtext", { group: "Notes" })],
  },
  packages: {
    table: "packages", title: "Packages", one: "package", path: "/packages", name: "name", create: true, remove: true, adminWrite: true,
    fields: [f("name", "Package name", "text", { required: true }), f("monthly_retainer_cents", "Monthly retainer", "money", { required: true }),
      f("posts_per_month", "Posts per month", "number", { required: true }), f("max_revisions", "Max revisions", "number", { required: true }),
      f("platforms_count", "Platforms", "number", { required: true }), f("description", "Description", "longtext"),
      f("upfront_percent", "Due up front (%)", "number", { required: true, min: 1, max: 100, group: "Payment" }),
      f("remainder_day", "Remainder on day", "number", { min: 1, max: 28, group: "Payment" })],
  },
  contracts: {
    table: "contracts", title: "Contracts", one: "contract", path: "/contracts", name: "name",
    fields: [f("name", "Contract name", "text", { readonly: true }), f("status", "Status", "status", { readonly: true }), { ...client, readonly: true },
      f("monthly_retainer_cents", "Monthly retainer", "money", { readonly: true }), f("sent_at", "Sent", "datetime", { readonly: true }),
      f("signed_at", "Signed", "datetime", { readonly: true }), f("signer_name", "Signed by", "text", { readonly: true }),
      f("signing_url", "Contract URL", "url", { readonly: true }), f("document_id", "Document ID", "text", { readonly: true })],
  },
  content: {
    table: "content_items", title: "Content Pipeline", one: "content", path: "/content", name: "title", create: true, remove: true,
    fields: [f("title", "Content title", "text", { required: true }), f("status", "Status", "status", { options: CONTENT_STATUSES, required: true }), client, assignee,
      f("platforms", "Platforms", "multiselect", { options: PLATFORMS }), f("format", "Format", "select", { options: FORMATS }), f("publish_date", "Publish date", "date"),
      f("description", "Description", "longtext"), f("caption", "Caption", "longtext"), f("internal_notes", "Internal notes (client never sees this)", "longtext")],
  },
  posts: {
    table: "posts", title: "Posts", one: "post", path: "/posts", name: "name", create: true, remove: true,
    fields: [f("name", "Post name", "text", { required: true }), f("status", "Status", "status", { options: ["Scheduled", "Published"], required: true }),
      f("platform", "Platform", "select", { options: PLATFORMS, required: true }), client, f("publish_date", "Publish date", "date"), f("url", "Post URL", "url"),
      ...["impressions", "reach", "likes", "comments", "shares", "saves", "clicks"].map((k) => f(k, k[0].toUpperCase() + k.slice(1), "number", { group: "Performance", required: true }))],
  },
  tasks: {
    table: "tasks", title: "Tasks", one: "task", path: "/tasks", name: "name", create: true, remove: true,
    fields: [f("name", "Task name", "text", { required: true }), f("status", "Status", "status", { options: ["Not started", "In progress", "Done"], required: true }), assignee,
      f("priority", "Priority", "select", { options: ["Low", "Medium", "High"], required: true }), f("due_date", "Due date", "date"), client,
      f("content_id", "Content", "relation", { relation: "content_items" }), f("notes", "Notes", "longtext")],
  },
  sops: {
    table: "sops", title: "SOPs", one: "SOP", path: "/sops", name: "name", create: true, remove: true,
    fields: [f("name", "SOP name", "text", { required: true }), f("department", "Department", "select", { options: ["Sales", "Onboarding", "Fulfillment", "Finance", "Maintenance"] }),
      f("purpose", "Purpose", "longtext"), f("done", "Written", "checkbox"), f("body", "Steps", "longtext", { group: "Procedure" })],
  },
  invoices: {
    table: "invoices", title: "Invoices", one: "invoice", path: "/invoices", name: "name", adminOnly: true,
    fields: [f("name", "Invoice name", "text", { readonly: true }), f("status", "Status", "status", { readonly: true }), f("amount_cents", "Amount", "money", { readonly: true }),
      f("issued_on", "Date", "date", { readonly: true }), f("due_on", "Due", "date", { readonly: true }), { ...client, readonly: true }, f("email", "Email", "email", { readonly: true }),
      f("hosted_url", "Invoice URL", "url", { readonly: true }), f("pdf_url", "PDF", "url", { readonly: true }), f("paid_at", "Paid", "datetime", { readonly: true })],
  },
  expenses: {
    table: "expenses", title: "Expenses", one: "expense", path: "/expenses", name: "name", create: true, remove: true, adminOnly: true,
    fields: [f("name", "Expense name", "text", { required: true }), f("spent_on", "Date", "date", { required: true }), f("amount_cents", "Amount", "money", { required: true }), client],
  },
  subscriptions: {
    table: "subscriptions", title: "Subscriptions", one: "subscription", path: "/subscriptions", name: "name", create: true, remove: true, adminOnly: true,
    fields: [f("name", "Subscription name", "text", { required: true }), f("active", "Active", "checkbox"), f("billing", "Billing", "select", { options: ["months", "years"], required: true }),
      f("billing_interval", "Interval", "number", { required: true, min: 1 }), f("cost_cents", "Cost", "money", { required: true }), f("renewal_date", "Renewal date", "date")],
  },
} satisfies Record<string, Entity>;

export type EntityKey = keyof typeof entities;
export const entity = (k: EntityKey): Entity => entities[k];

/** Turns what someone typed into a database value, or throws a message they can act on. */
export function parseField(field: Field, v: unknown): unknown {
  const bad = (m: string): never => { throw new Error(`${field.label}: ${m}`); };
  if (field.type === "checkbox") return v === true || v === "true";
  if (field.type === "multiselect") {
    const list = Array.isArray(v) ? v : [];
    return list.every((x) => field.options!.includes(x)) ? [...new Set(list)] : bad("unknown option.");
  }
  const s = typeof v === "string" ? v.trim() : v == null ? "" : String(v);
  if (!s) return field.required ? bad("can't be empty.") : null;
  switch (field.type) {
    case "money": case "number": {
      const n = Number(s.replace(/[$,\s]/g, ""));
      if (!Number.isFinite(n) || n < (field.min ?? 0) || n > (field.max ?? 20_000_000)) return bad(field.max ? `enter a number from ${field.min} to ${field.max}.` : "enter a valid number.");
      if (field.type === "money") return Math.round(n * 100);
      return Number.isInteger(n) ? n : bad("enter a whole number.");
    }
    case "email": return /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(s) ? s.toLowerCase() : bad("enter a valid email address.");
    case "url": {
      const u = /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`;
      return URL.canParse(u) && /^https?:$/.test(new URL(u).protocol) ? u : bad("enter a valid link.");
    }
    case "date": return /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s)) ? s : bad("enter a valid date.");
    case "datetime": return isNaN(Date.parse(s)) ? bad("enter a valid date and time.") : new Date(s).toISOString();
    case "select": case "status": return field.options!.includes(s) ? s : bad("unknown option.");
    case "relation": return /^[0-9a-f-]{36}$/i.test(s) ? s : bad("unknown record.");
    default: return s.length > 20_000 ? bad("is too long.") : s;
  }
}

import { isSplit, payPlan, splitRetainer } from "./billing";
import { plainMoney } from "./format";
import { admin, must, type Row } from "./supabase/admin";

type Person = { id: string; name: string; email: string };
type Notice = { title: string; detail: string; link: string; to: Person[] };

/** What to tell the team about an event, and who. Null when it isn't news: for example, something a teammate did. */
export async function noticeFor(e: Row<"events">): Promise<Notice | null> {
  const db = admin(), team = must(await db.from("members").select("id,name,email,role").eq("agency_id", e.agency_id)), admins = team.filter((m) => m.role !== "member");
  const c = e.client_id ? (await db.from("clients").select("id,name,contact_name,owner_id").eq("id", e.client_id).maybeSingle()).data : null, who = c?.contact_name || c?.name || "The client", name = c?.name ?? "A client";
  const sales = [...admins, ...team.filter((m) => m.role === "member" && m.id === c?.owner_id)], page = `/clients/${c?.id}`, id = e.entity_id ?? "";
  switch (e.type) {
    case "lead.created": return c && !c.owner_id ? { title: `New lead: ${name}`, detail: `${who} left their details on your booking page.`, link: page, to: sales } : null;
    case "meeting.booked": {
      const { data: m } = await db.from("meetings").select("cal_uid").eq("id", id).maybeSingle();
      return m?.cal_uid ? { title: `${name} booked a call`, detail: "It's on your calendar.", link: `/meetings?open=${id}`, to: sales } : null;
    }
    case "contract.viewed": return { title: `${name} opened the contract`, detail: `${who} is reading it for the first time.`, link: page, to: sales };
    case "contract.signed": {
      const { data: k } = await db.from("contracts").select("signer_name,monthly_retainer_cents,terms").eq("id", id).maybeSingle();
      const plan = payPlan(k?.terms), due = splitRetainer(k?.monthly_retainer_cents ?? 0, plan.upfront_percent);
      return { title: `${name} signed the contract`, detail: `Signed by ${k?.signer_name || who}, ${plainMoney(k?.monthly_retainer_cents)} a month. ${isSplit(plan) ? `The ${plainMoney(due.upfront)} deposit invoice goes out on its own.` : "The first invoice goes out on its own."}`, link: page, to: sales };
    }
    case "contract.declined": {
      const { data: k } = await db.from("contracts").select("decline_reason").eq("id", id).maybeSingle();
      return { title: `${name} declined the contract`, detail: k?.decline_reason ? `“${k.decline_reason}”` : "They didn't give a reason.", link: page, to: sales };
    }
    case "invoice.paid": case "invoice.overdue": {
      const { data: i } = await db.from("invoices").select("amount_cents,kind").eq("id", id).maybeSingle();
      if (!i) return null;
      return e.type === "invoice.paid" ? { title: `${name} paid ${plainMoney(i.amount_cents)}`, detail: i.kind === "first" ? "Onboarding has started: they get the welcome email and their portal." : "The invoice is paid.", link: `/invoices?open=${id}`, to: admins }
        : { title: `${name} is late on ${plainMoney(i.amount_cents)}`, detail: "The invoice is past its due date.", link: `/invoices?open=${id}`, to: admins };
    }
    case "onboarding.submitted": return { title: `${name} filled in the onboarding form`, detail: "Their answers are on the client page.", link: `${page}?tab=brand`, to: sales };
    case "content.approved": case "content.changes_requested": {
      const decision = e.type === "content.approved" ? "approved" : "changes_requested";
      const [{ data: item }, { data: review }] = await Promise.all([db.from("content_items").select("title,assignee_id").eq("id", id).maybeSingle(),
        db.from("content_reviews").select("feedback").eq("content_id", id).eq("decision", decision).gte("created_at", new Date(Date.parse(e.created_at) - 60_000).toISOString()).limit(1).maybeSingle()]);
      if (!item || !review) return null; // moved by a teammate, not by the client
      const own = team.filter((m) => m.id === item.assignee_id);
      return { title: decision === "approved" ? `${name} approved a post` : `${name} asked for changes`, detail: decision === "approved" ? `“${item.title}”` : `“${item.title}”: ${review.feedback}`, link: `/content/${id}`, to: own.length ? own : admins };
    }
  }
  return null;
}

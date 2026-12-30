import { DEFAULT_TEMPLATE } from "@/lib/contract-text";
import { env } from "@/lib/env";
import { getMember } from "@/lib/session";
import { admin, must } from "@/lib/supabase/admin";

/** What the "New…" pop-ups need to offer: clients, people, packages and the contract text. */
export async function GET() {
  const m = await getMember();
  if (!m) return Response.json({ message: "Not found" }, { status: 404 });
  const db = admin(), a = m.agencyId;
  const [clients, members, packages, agency, on, open] = await Promise.all([
    db.from("clients").select("id,name,stage,contact_name,email,legal_name,billing_email,country,start_date,billing_day,package_id,monthly_retainer_cents,posts_per_month,max_revisions,platforms_count").eq("agency_id", a).order("name").limit(1000).then(must),
    db.from("members").select("id,name,email").eq("agency_id", a).order("name").then(must),
    db.from("packages").select("id,name,monthly_retainer_cents,posts_per_month,max_revisions,platforms_count,upfront_percent,remainder_day").eq("agency_id", a).order("monthly_retainer_cents").then(must),
    db.from("agencies").select("name,contract_template,payment_terms_days").eq("id", a).single().then(must),
    db.from("integrations").select("provider").eq("agency_id", a).in("provider", ["documenso", "stripe"]).then(must),
    db.from("contracts").select("id,client_id").eq("agency_id", a).in("status", ["Preparing", "Sent"]).then(must)]);
  const missing = env.sandbox ? [] : ([["documenso", "Documenso, which handles the signature"], ["stripe", "Stripe, which sends the first invoice once it's signed"]] as const).filter(([p]) => !on.some((x) => x.provider === p)).map(([, l]) => l);
  return Response.json({ me: m.id, isAdmin: m.isAdmin, clients, members: members.map((x) => ({ id: x.id, name: x.name || x.email })), packages, open, missing, agency: { name: agency.name, terms: agency.payment_terms_days, template: agency.contract_template || DEFAULT_TEMPLATE } });
}

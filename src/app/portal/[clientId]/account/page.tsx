import { LocalDay, LocalWhen } from "@/components/app/bits";
import { Blank, Rows } from "@/components/app/kit";
import { Section } from "@/components/app/page";
import { Title } from "@/components/app/portal";
import { Pill } from "@/components/app/tag";
import { Button } from "@/components/ui/button";
import { day, invoiceNo, isoDay, plainMoney } from "@/lib/format";
import { sayInvoice } from "@/lib/say";
import { requirePortal } from "@/lib/portal";
import { admin, must } from "@/lib/supabase/admin";

const L = ({ href, children }: { href: string | null; children: string }) => (href ? <a href={href} target="_blank" rel="noreferrer" className="text-[13px] font-medium text-muted-foreground hover:text-foreground">{children}</a> : null);
export default async function Account({ params }: PageProps<"/portal/[clientId]/account">) {
  const { clientId } = await params, a = await requirePortal(clientId), db = admin();
  const [inv, con, meet, users] = await Promise.all([
    db.from("invoices").select("id,name,status,amount_cents,issued_on,hosted_url,pdf_url").eq("client_id", clientId).in("status", ["Sent", "Paid", "Overdue"]).order("issued_on", { ascending: false }).then(must),
    db.from("contracts").select("id,status,signed_at,provider,view_token,terms,monthly_retainer_cents").eq("client_id", clientId).in("status", ["Sent", "Signed"]).order("created_at", { ascending: false }).then(must),
    db.from("meetings").select("id,name,status,starts_at,call_url").eq("client_id", clientId).neq("status", "Cancelled").order("starts_at", { ascending: false }).then(must),
    db.from("client_users").select("id,email").eq("client_id", clientId).order("created_at").then(must)]);
  const write = a.client.agencies?.reply_to || a.client.agencies?.sender_email, k = con[0], ahead = meet.filter((m) => m.status === "Scheduled" && m.starts_at && m.starts_at >= isoDay());
  return <main className="space-y-4"><Title title="Account" /><div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_302px]">
    <div className="min-w-0 space-y-4"><Section title="Invoices">{inv.length ? <div data-box><Rows>{inv.map((i) => { const [text, tone] = sayInvoice(i); return <li key={i.id} className="flex min-h-[54px] flex-wrap items-center gap-x-3 gap-y-1.5 px-[18px] py-2"><div className="min-w-32 flex-1"><div className="font-medium">{day(i.issued_on).replace(/, \d{4}$/, "")}</div><div className="text-[13px] leading-[18px] text-faint [overflow-wrap:anywhere]">{String(i.name).includes("of 2") ? String(i.name).split(" · ").pop() : invoiceNo(i.name)}</div></div><Pill tone={tone}>{text}</Pill><span className="font-medium tabular-nums">{plainMoney(i.amount_cents)}</span>{i.status !== "Paid" && i.hosted_url ? <Button size="sm" asChild><a href={i.hosted_url} target="_blank" rel="noreferrer">Pay now</a></Button> : i.pdf_url ? <L href={i.pdf_url}>Download</L> : <L href={i.hosted_url}>View</L>}</li>; })}</Rows></div> : <Blank>No invoices yet.</Blank>}</Section>
      {meet.length > 0 && <Section title="Meetings"><div data-box><Rows>{(ahead.length ? ahead : meet.slice(0, 5)).map((m) => <li key={m.id} className="flex min-h-[54px] items-center gap-3 px-[18px] py-2"><div className="min-w-0 flex-1"><div className="font-medium">{m.name}</div><div className="text-[13px] leading-[18px] text-faint">{m.starts_at && <LocalWhen iso={m.starts_at} />}</div></div>{ahead.includes(m) && <L href={m.call_url}>Join call</L>}</li>)}</Rows></div></Section>}</div>
    <div className="space-y-4">{k && <Section className="rounded-xl border px-4 py-4 sm:px-5" title="Your contract" action={<Pill>{k.status}</Pill>}><p className="text-muted-foreground">{terms(k)}{k.signed_at ? <> Signed on <LocalDay iso={k.signed_at} />.</> : " Waiting for your signature."}</p><div className="mt-3">{k.status === "Signed" && k.provider === "documenso" ? <Button variant="outline" asChild><a href={`/api/contract-pdf/${k.view_token}`}>Download PDF</a></Button> : <Button variant={k.status === "Signed" ? "outline" : "default"} asChild><a href={`/contract/${k.view_token}${k.status === "Signed" ? "?read=1" : ""}`}>{k.status === "Signed" ? "Read it again" : "Review and sign"}</a></Button>}</div></Section>}
      <Section className="rounded-xl border px-4 py-4 sm:px-5" title="Who can log in"><ul className="space-y-1">{users.map((u) => <li key={u.id} className="[overflow-wrap:anywhere]">{u.email}</li>)}</ul>{!users.length && <p className="text-muted-foreground">Nobody yet.</p>}<p className="mt-3 text-[13px] leading-[18px] text-faint">To add a colleague, ask {a.client.agencies?.name}.</p></Section>
      {write && <Section className="rounded-xl border px-4 py-4 sm:px-5" title="Questions?"><p className="text-muted-foreground">Write to <a className="text-foreground underline underline-offset-4 [overflow-wrap:anywhere]" href={`mailto:${write}`}>{write}</a>.</p></Section>}</div></div>
  </main>;
}
const terms = (k: { terms: unknown; monthly_retainer_cents: number }) => { const t = k.terms as { package?: string; upfront_percent?: number; remainder_day?: number | null } | null, p = t?.package; const split = (t?.upfront_percent ?? 100) < 100 && t?.remainder_day; return `${p ? `${p} package, ` : ""}${plainMoney(k.monthly_retainer_cents)} a month${split ? `, ${t!.upfront_percent}% up front and the rest on day ${t!.remainder_day}` : ""}.`; };

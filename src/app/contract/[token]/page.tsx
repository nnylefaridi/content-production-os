import { Check } from "lucide-react";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { sandboxSign } from "@/app/actions/public";
import { AutoRefresh } from "@/components/app/bits";
import { ContractBody } from "@/components/app/contract-body";
import { ContractSeen, SignLink } from "@/components/app/contract-visit";
import { LabeledInput, Public } from "@/components/app/inputs";
import { Logo } from "@/components/app/kit";
import { StateForm } from "@/components/app/state-form";
import { Button } from "@/components/ui/button";
import { isSplit, payPlan, splitRetainer } from "@/lib/billing";
import { contractText, type Terms } from "@/lib/contract-text";
import { isViewToken } from "@/lib/contract-track";
import { env } from "@/lib/env";
import { count, day, plainMoney } from "@/lib/format";
import { faceUrl } from "@/lib/files";
import { getMember } from "@/lib/session";
import { admin } from "@/lib/supabase/admin";
import { first } from "@/lib/words";

export const metadata = { title: "Your agreement", referrer: "no-referrer" as const };
/** What the client opens from the email. Reading happens here, so visits are counted; the signature itself is Documenso's. */
export default async function Contract({ params, searchParams }: PageProps<"/contract/[token]">) {
  const { token } = await params, q = await searchParams;
  if (!isViewToken(token)) notFound();
  const { data: c } = await admin().from("contracts").select("id,client_id,name,status,terms,body,provider,signing_url,signed_at,signer_name,sent_at,created_at,monthly_retainer_cents,agency_id,agencies(name,contract_template,sender_email,reply_to,logo_path),clients(name,contact_name,email)").eq("view_token", token).maybeSingle();
  if (!c || c.status === "Preparing") notFound();
  const mine = (await getMember())?.all.some((a) => a.id === c.agency_id), sandbox = c.provider === "sandbox", agency = c.agencies?.name ?? "", t = c.terms as unknown as Terms, who = c.clients?.contact_name, write = c.agencies?.reply_to || c.agencies?.sender_email, logo = await faceUrl(c.agencies?.logo_path);
  const visit = mine ? <p className="bg-brand-soft px-5 py-2 text-center text-[13px]">You&apos;re logged in to {agency}, so this visit isn&apos;t counted. Open the link in a private window to see it as your client does.</p> : <ContractSeen token={token} />;
  if (c.status === "Signed" && !q.read) return <>{visit}<Signed c={c} token={token} agency={agency} logo={logo} name={first(c.signer_name || who, "")} write={write} /></>;
  const text = c.body || contractText(c.agencies?.contract_template, t), open = c.status === "Sent", done = open && q.signed && !sandbox;
  const sign = done ? <><AutoRefresh active every={3} /><p role="status" className="rounded-lg bg-good-soft px-4 py-3 text-good">Thank you. We&apos;re finishing up your signature. This takes a few seconds.</p></>
    : open && sandbox && env.sandbox ? <><p className="mb-3 text-[13px] leading-[18px] text-warn">Test mode: this stands in for Documenso. It is not a real signature.</p><StateForm action={sandboxSign.bind(null, token)} submit="Sign contract"><LabeledInput label="Type your full name" name="name" required /></StateForm></>
    : open && !sandbox && c.signing_url ? <SignLink token={token} href={c.signing_url} />
    : c.status === "Signed" ? <p role="status" className="rounded-lg bg-good-soft px-4 py-3 text-good">Signed{c.signer_name ? ` by ${c.signer_name}` : ""}{c.signed_at ? ` on ${day(c.signed_at.slice(0, 10))}` : ""}.</p>
    : <p className="rounded-lg bg-muted px-4 py-3">{open ? `This contract can't be signed right now. Please contact ${agency}.` : `This contract was ${c.status.toLowerCase()}. Contact ${agency} if you have questions.`}</p>;
  const real = open && !sandbox && !!c.signing_url && !done;
  return <>{visit}<Public agency={agency} logo={logo} right={`For ${[who, c.clients?.name].filter(Boolean).join(", ")}`} className="mx-auto grid w-full max-w-[944px] items-start gap-4 px-3 py-4 pb-28 sm:px-6 sm:py-[33px] lg:grid-cols-[minmax(0,1fr)_272px] lg:gap-[26px] lg:pb-10">
    <main className="min-w-0 rounded-xl border bg-card px-5 py-6 max-lg:order-2 sm:px-[52px] sm:py-11">
      <div className="mb-5 flex items-center justify-between gap-4 border-b pb-5 max-sm:hidden"><span className="flex items-center gap-2 font-medium"><Logo name={agency} size={22} src={logo} />{agency}</span><span className="text-[13px] text-faint">{day((c.sent_at ?? c.created_at).slice(0, 10))}</span></div>
      <h1 className="text-[22px] leading-8 font-semibold tracking-[-0.022em] sm:text-[28px] sm:leading-9">Retainer Agreement</h1>
      <div className="my-4 grid gap-4 max-sm:hidden sm:grid-cols-2">{[["Agency", agency], ["Client", [t.legal_name || c.clients?.name, t.country].filter(Boolean).join(", ")]].map(([k, v]) => <div key={k}><div className="text-[13px] leading-[18px] text-faint">{k}</div><div className="font-medium">{v}</div></div>)}</div>
      <ContractBody text={text} />
      <div className="mt-8 grid gap-6 sm:grid-cols-2">{[["For the Agency", agency, ""], ["For the Client", c.signer_name || who || c.clients?.name, c.signed_at ? `Signed ${day(c.signed_at.slice(0, 10))}` : ""]].map(([k, v, s]) => <div key={k}><div className="text-[13px] leading-[18px] text-faint">{k}</div><div className="mt-8 border-t pt-2 font-medium">{v}</div>{s && <div className="text-[13px] leading-[18px] text-faint">{s}</div>}</div>)}</div></main>
    <aside className="space-y-4 max-lg:contents">
      <section className="rounded-xl border bg-card p-5 max-lg:order-1"><h2 className="font-semibold">In short</h2><p className="mt-2 text-[28px] leading-9 font-semibold tracking-[-0.025em] tabular-nums">{plainMoney(c.monthly_retainer_cents)}</p><p className="text-[13px] text-muted-foreground">a month{t.package && `, ${t.package} package`}</p>
        <dl className="mt-3 space-y-2 border-t pt-3">{(() => { const plan = payPlan(t), due = splitRetainer(c.monthly_retainer_cents, plan.upfront_percent); return ([["Due when you sign", isSplit(plan) && `${plainMoney(due.upfront)} deposit`], ["Remainder", isSplit(plan) && plan.remainder_day && `${plainMoney(due.remainder)} on day ${plan.remainder_day}`], ["Posts", t.posts_per_month && `${t.posts_per_month} a month`], ["Platforms", t.platforms_count && `Up to ${t.platforms_count}`], ["Changes", t.max_revisions != null && `${count(t.max_revisions, "round")} per post`], ["Starts", t.start_date && day(t.start_date)], ["Ends", /30 days' written notice/.test(text) && "30 days' notice"]] as [string, ReactNode][]).filter(([, v]) => v).map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-[13px] text-faint">{k}</dt><dd className="text-right">{v}</dd></div>); })()}</dl>
        <div className={real ? "mt-3 max-lg:hidden" : "mt-4"}>{sign}</div>{real && <p className="mt-3 text-[13px] leading-[18px] text-faint max-lg:hidden">You sign on the next page. It takes about 2 minutes.</p>}</section>
      {write && open && <section className="rounded-xl border bg-card p-4 max-lg:order-3"><h2 className="font-medium">Something not right?</h2><p className="mt-1 mb-2 text-[13px] leading-[18px] text-muted-foreground">Tell us before you sign, and we&apos;ll change it.</p><Button variant="outline" asChild><a href={`mailto:${write}?subject=${encodeURIComponent(`Question about ${c.name}`)}`}>Ask a question</a></Button></section>}</aside>
    {real && <div className="fixed inset-x-0 bottom-0 border-t bg-card p-3 lg:hidden">{sign}</div>}</Public></>;
}

const Step = ({ n, ok, title, text, children }: { n: number; ok?: boolean; title: string; text: string; children?: ReactNode }) => <li className="flex flex-wrap items-center gap-3 px-5 py-3.5"><span className={`grid size-[19px] shrink-0 place-items-center rounded-full text-xs font-medium ${ok ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>{ok ? <Check aria-label="Done" className="size-3" strokeWidth={2.5} /> : n}</span><div className="min-w-40 flex-1"><p className="font-medium">{title}</p><p className="text-[13px] leading-[18px] text-muted-foreground">{text}</p></div>{children}</li>;

type Row = { client_id: string; provider: string | null; signed_at: string | null; clients: { name: string; email: string | null } | null };
/** Right after signing: what is done, and the one thing left before work starts. */
async function Signed({ c, token, agency, logo, name, write }: { c: Row; token: string; logo?: string; agency: string; name: string; write?: string | null }) {
  const { data: inv } = await admin().from("invoices").select("status,amount_cents,hosted_url").eq("client_id", c.client_id).gte("created_at", c.signed_at ?? "").in("status", ["Sent", "Overdue", "Paid"]).order("created_at").limit(1).maybeSingle(), paid = inv?.status === "Paid", file = c.provider === "documenso";
  return <Public agency={agency} logo={logo} right={c.clients?.name} className="mx-auto w-full max-w-[560px] px-4 py-10 sm:px-6 sm:py-[70px]"><main><AutoRefresh active={!inv} every={4} />
    <span aria-hidden className="grid size-[38px] place-items-center rounded-[10px] bg-good text-white"><Check className="size-5" /></span>
    <h1 className="mt-6 text-[26px] leading-9 font-semibold tracking-[-0.025em] sm:text-[28px]">Signed. Welcome to {agency}{name && `, ${name}`}.</h1><p role="status" className="mt-0.5 text-muted-foreground">{paid ? "Everything is done here. We can start." : "There's one thing left before we start."}</p>
    <ol className="mt-6 divide-y rounded-xl border bg-card">
      <Step n={1} ok title="Your contract is signed" text={file ? `The signed PDF is on its way to ${c.clients?.email ?? "you"}.` : "You can read it again whenever you like."}><Button variant="ghost" size="sm" asChild>{file ? <a href={`/api/contract-pdf/${token}`}>Download PDF</a> : <a href="?read=1">Read it</a>}</Button></Step>
      <Step n={2} ok={paid} title={paid ? "The first invoice is paid" : inv ? `Pay the first invoice, ${plainMoney(inv.amount_cents)}` : "Pay the first invoice"} text={paid ? "Thank you." : inv ? "It's also in your email. Work starts once it's paid." : "We're getting it ready. It also comes by email."}>{!paid && inv?.hosted_url && <Button asChild><a href={inv.hosted_url}>Pay {plainMoney(inv.amount_cents)}</a></Button>}</Step>
      <Step n={3} title="Tell us about your brand" text={paid ? "Check your email for a short form and your own client portal." : "After payment you get a short form and your own client portal."} /></ol>
    {write && <p className="mt-6 text-[13px] text-faint">Questions? Write to <a href={`mailto:${write}`} className="hover:text-foreground">{write}</a></p>}</main></Public>;
}

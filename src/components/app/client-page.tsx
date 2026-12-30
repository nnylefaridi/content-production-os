import { Clapperboard, Wallet } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { loadTrack } from "@/lib/contract-track";
import { list, lookups } from "@/lib/data";
import { env } from "@/lib/env";
import { browserConfig, signedUrls } from "@/lib/files";
import { isSplit, payPlan, splitRetainer } from "@/lib/billing";
import { addDays, ago, count, dueBy, dueIn, invoiceNo, isoDay, lastMonths, monthName, plainMoney, shortDay } from "@/lib/format";
import { eventName, label } from "@/lib/look";
import { posters } from "@/lib/media";
import { change, sayInvoice } from "@/lib/say";
import { requireMember } from "@/lib/session";
import { admin } from "@/lib/supabase/admin";
import { first } from "@/lib/words";
import { CopyButton, DeleteButton, LocalDay, LocalTime, LocalWhen, RemindButton, TaskCheck } from "./bits";
import { NewButton } from "./new-record";
import { InvoiceDialog, PortalAccess } from "./client-actions";
import { SendContractButton } from "./contract-dialog";
import { ContractTracker } from "./contract-tracker";
import type { Rec } from "./field";
import { Fields, TitleField } from "./fields";
import { AutoStatus, automations, steps, type Auto } from "./history";
import { Avatar, Blank, Cover, Empty, Fact, Facts, Lines, Person, Stat, Stats, Table } from "./kit";
import { Chips, Group, More, PageShell, Section, Stack } from "./page";
import { Platform, Platforms } from "./platforms";
import { Pill, Tag } from "./tag";
import { Bars } from "./thumb";
import { FacePicker } from "./uploads";

const TABS = [["overview", "Overview"], ["content", "Content"], ["work", "Meetings and tasks"], ["money", "Contract and invoices"], ["brand", "Brand and files"], ["activity", "Activity"]] as const;
const mine = (id: string, o: string, ascending = false) => (q: Parameters<NonNullable<Parameters<typeof list>[1]>>[0]) => q.eq("client_id", id).order(o, { ascending });
type Parts = Promise<{ main: React.ReactNode; side?: React.ReactNode }>;
type P = { show: string; row: Rec; m: Awaited<ReturnType<typeof requireMember>>; lk: Awaited<ReturnType<typeof lookups>>; events: Auto[] };

export async function ClientPage({ row, tab: t, show }: { row: Rec; tab: string; show: string }) {
  const m = await requireMember(), id = row.id, tab = TABS.find((x) => x[0] === t)?.[0] ?? "overview", href = (k: string) => `/clients/${id}${k === "overview" ? "" : `?tab=${k}`}`;
  const [lk, events] = await Promise.all([lookups("members", "packages", "clients"), m.isAdmin ? automations(m.agencyId, id) : []]), p = { row, m, lk, events };
  const primary = tab === "work" ? <NewButton entity="tasks" defaults={{ client_id: id, assignee_id: m.id }} label="New task" goto="/tasks" /> : tab === "money" && m.isAdmin ? <InvoiceDialog clientId={id} /> : <NewButton entity="content" defaults={{ client_id: id }} label="New post" />;
  const { main, side } = await { overview: Overview, content: Content, work: Work, money: Money, brand: Brand, activity: Activity }[tab]({ ...p, show });
  return (
    <PageShell area="clients" crumb={[{ href: "/clients", label: "Clients" }]} tabs={TABS.map(([k, l]) => ({ href: href(k), label: l }))} current={href(tab)} before={<FacePicker config={browserConfig()} what="client" id={id} name={String(row.name)} agencyId={m.agencyId} has={!!row.logo_path}><Avatar name={String(row.name)} color={row.color as number} size={20} /></FacePicker>} title={<TitleField entity="clients" row={row} />} side={side}
      actions={<><Button variant="outline" className="max-sm:hidden" asChild><a href={`/portal/${id}`} target="_blank" rel="noreferrer">View portal</a></Button>{row.slack_channel_id && row.slack_channel_id !== "sandbox" ? <Button variant="outline" className="max-lg:hidden" asChild><a href={`https://slack.com/app_redirect?channel=${row.slack_channel_id}`} target="_blank" rel="noreferrer">Open Slack</a></Button> : null}{primary}</>}>
      <AutoStatus events={events} />
      {main}
    </PageShell>
  );
}

const day = (c: Rec) => (c.publish_date ? dueIn(String(c.publish_date)).replace("Late, ", "") : "No date yet");

async function Overview({ row, m, lk }: P): Parts {
  const id = row.id, month = isoDay().slice(0, 7), [prev, cur] = lastMonths(2);
  const [content, posts, meetings, invoices, portal, asked, tasks] = await Promise.all([list("content_items", mine(id, "publish_date", true)), list("posts", mine(id, "publish_date"), "id,name,platform,reach,publish_date,status"), list("meetings", mine(id, "starts_at", true)), m.isAdmin ? list("invoices", mine(id, "issued_on")) : [],
    admin().from("client_users").select("id,email").eq("agency_id", m.agencyId).eq("client_id", id).order("created_at").then((r) => r.data ?? []),
    admin().from("events").select("entity_id,created_at").eq("agency_id", m.agencyId).eq("client_id", id).eq("type", "content.ready_for_review").order("created_at", { ascending: false }).limit(300).then((r) => r.data ?? []), list("tasks", mine(id, "due_date", true))]);
  const waiting = content.filter((c) => c.status === "Ready for Client Review"), moves = content.filter((c) => c.status === "Revisions"), out = content.filter((c) => c.status === "Published" && String(c.publish_date).startsWith(month)), who = first(row.contact_name as string, "the client"), Who = first(row.contact_name as string, "The client");
  const [reviews, pics] = await Promise.all([moves.length ? list("content_reviews", (q) => q.in("content_id", moves.map((c) => c.id)).eq("decision", "changes_requested").order("created_at", { ascending: false })) : [], posters(content.filter((c) => ["Revisions", "Ready for Client Review", "Client Approved", "Scheduled", "In Production"].includes(c.status as string)).map((c) => c.id))]);
  const live = posts.filter((p) => p.status === "Published"), inM = (x: string) => live.filter((p) => String(p.publish_date).startsWith(x)), sum = (l: Rec[], k: string) => l.reduce((a, r) => a + ((r[k] as number) ?? 0), 0), reach = sum(inM(cur), "reach"), before = sum(inM(prev), "reach"), best = inM(cur).filter((p) => p.reach).sort((a, b) => (b.reach as number) - (a.reach as number)).slice(0, 6);
  const due = invoices.find((i) => ["Sent", "Overdue"].includes(i.status as string)), today = isoDay(), soon = addDays(30);
  const coming = [...content.filter((c) => ["Scheduled", "Client Approved"].includes(c.status as string) && c.publish_date && String(c.publish_date) >= today && String(c.publish_date) <= soon).map((c) => ({ k: c.id, d: String(c.publish_date), t: String(c.title), s: (c.platforms as string[]).join(", "), h: `/content/${c.id}` })), ...meetings.filter((x) => x.status === "Scheduled" && x.starts_at && String(x.starts_at) >= today).map((x) => ({ k: x.id, d: String(x.starts_at), t: label(String(x.type)), s: "", h: `/meetings?open=${x.id}` })), ...(due?.due_on ? [{ k: due.id, d: String(due.due_on), t: `Invoice due, ${plainMoney(due.amount_cents as number)}`, s: "", h: `/invoices?open=${due.id}` }] : [])].sort((a, b) => a.d.localeCompare(b.d)).slice(0, 5);
  const team = [...new Set([row.owner_id, ...content.filter((c) => !["Published", "Declined"].includes(c.status as string)).map((c) => c.assignee_id), ...tasks.filter((x) => x.status !== "Done").map((x) => x.assignee_id)])].filter((x): x is string => !!x && !!lk.members?.[x as string]).map((x) => lk.members![x]);
  const pic = (c: Rec) => <Cover title={String(c.title)} color={row.color as number} image={pics[c.id]?.image} className="w-7 rounded" />;
  const line = (c: Rec, text: React.ReactNode, end: React.ReactNode, strong?: boolean) => <li key={c.id} className="flex min-h-[46px] items-center gap-3 py-1.5">{pic(c)}<span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center sm:gap-4"><Link href={`/content/${c.id}`} className="truncate font-medium hover:underline sm:w-[32%] sm:shrink-0">{String(c.title)}</Link><span className={`min-w-0 flex-1 truncate max-sm:text-[13px] ${strong ? "" : "text-muted-foreground"}`}>{text}</span></span><span className="flex shrink-0 justify-end sm:w-28">{end}</span></li>;
  const ready = content.filter((c) => ["Client Approved", "Scheduled"].includes(c.status as string)), making = content.filter((c) => c.status === "In Production"), owner = (c: Rec) => { const x = lk.members?.[c.assignee_id as string]; return x ? <Person name={x} /> : null; }, quiet = !moves.length && !waiting.length && !ready.length && !making.length, plan = <NewButton entity="content" defaults={{ client_id: id }} label="New post" />;
  return { main: <><Stats three>
    <Stat label="Monthly" value={plainMoney(row.monthly_retainer_cents as number) || "Not set"} sub={!m.isAdmin ? "the retainer" : due ? `${plainMoney(due.amount_cents as number)} ${due.status === "Overdue" ? "late" : "open"}` : "nothing owed"} />
    <Stat label="Posts" value={`${out.length}${row.posts_per_month ? ` of ${row.posts_per_month}` : ""}`} sub="out this month" />
    <Stat label="Reach" value={reach.toLocaleString("en-US")} change={change(reach, before)} sub={`in ${monthName(cur)}`} /></Stats>
    {quiet && <Blank icon={Clapperboard} title="Nothing on the go" action={plan}>Posts you make for {row.name as string} show up here, with whoever has the next step.</Blank>}
    {moves.length > 0 && <Section flush title="Needs you" mark="move" count={moves.length}><Lines>{moves.map((c) => { const said = reviews.find((r) => r.content_id === c.id)?.feedback; return line(c, `${Who}: ${said ? String(said) : "asked for changes"}`, <Button asChild><Link href={`/content/${c.id}`}>Open post</Link></Button>, true); })}</Lines></Section>}
    {waiting.length > 0 && <Section flush title={`Waiting on ${who}`} mark="waiting" count={waiting.length}><Lines>{waiting.map((c) => { const e = asked.find((x) => x.entity_id === c.id); return line(c, `Sent for approval${e ? ` ${ago(e.created_at)}` : ""}`, <RemindButton what="review" id={id} client={String(row.name)} name={row.contact_name as string} to={portal.map((u) => u.email).join(", ") || (row.email as string)} label={who === "the client" ? "Send reminder" : `Nudge ${who}`} />); })}</Lines></Section>}
    {ready.length > 0 && <Section flush title="Going out next" mark="Client Approved" count={ready.length}><Lines>{ready.slice(0, 10).map((c) => line(c, <span className="flex items-center gap-2">{label(String(c.status))}<Platforms of={c.platforms} size={14} /></span>, <span className="shrink-0 text-muted-foreground">{day(c)}</span>))}</Lines></Section>}
    {making.length > 0 && <Section flush title="Being made" mark="In Production" count={making.length}><Lines>{making.slice(0, 10).map((c) => line(c, c.format ? label(String(c.format)) : "Post", owner(c)))}</Lines></Section>}
    {best.length > 0 && <Section flush title={`Most seen in ${monthName(cur)}`} note={`${reach.toLocaleString("en-US")} people in total`}><div className="border-b px-4 py-4 sm:px-5"><Bars rows={best.map((p) => ({ key: p.id, name: <span className="flex items-center gap-2"><Platform of={String(p.platform)} /><span className="truncate">{String(p.name)}</span></span>, value: p.reach as number }))} w="sm:w-64" /></div></Section>}</>,
  side: <>
    <Section title="About"><Fields entity="clients" row={row} lookups={lk} keys={["stage", "package_id", "start_date", "owner_id", "slack_channel_name"]} names={{ stage: "Status", package_id: "Package", start_date: "Since", owner_id: "Owner", slack_channel_name: "Slack" }} /></Section>
    <Section title="Contact"><Fields entity="clients" row={row} lookups={lk} keys={["contact_name", "email"]} names={{ contact_name: "Name" }} /></Section>
    <Section title="Coming up">{coming.length ? <ul className="space-y-2.5">{coming.map((x) => <li key={x.k} className="flex gap-3"><span className="w-20 shrink-0 text-[13px] leading-5 text-faint">{dueIn(x.d)}</span><Link href={x.h} className="min-w-0 hover:underline">{x.t}</Link></li>)}</ul> : <div className="space-y-2.5"><p className="text-muted-foreground">Nothing in the next 30 days.</p><NewButton entity="meetings" defaults={{ client_id: id, type: "Monthly Review" }} label="Plan a meeting" variant="outline" goto="/meetings" /></div>}</Section>
    {team.length > 0 && <Section title="Team"><ul className="space-y-2">{team.map((x) => <li key={x} className="flex items-center gap-2"><Person name={x} size={20} />{x}</li>)}</ul></Section>}
    <Section title="Client portal"><p className="mb-3 text-[13px] leading-[18px] text-muted-foreground">{portal.length ? `${portal.length === 1 ? Who : count(portal.length, "person", "people")} can log in and approve posts.` : "Nobody can log in yet. Invite them by email."}</p><PortalAccess clientId={id} users={portal} url={`${env.appUrl}/portal/${id}`} /></Section></> };
}

async function Content({ row, lk }: P): Parts {
  const all = await list("content_items", mine(row.id, "publish_date", true)), who = first(row.contact_name as string, "client"), groups = [["Changes asked", ["Revisions"]], [`With ${who}`, ["Ready for Client Review"]], ["Approved and scheduled", ["Client Approved", "Scheduled"]], ["Being made", ["In Production"]], ["Ideas", ["Idea"]], ["Published", ["Published"]], ["Declined", ["Declined"]]] as const;
  const shown = groups.map(([t, s]) => { const l = all.filter((c) => (s as readonly string[]).includes(c.status as string)); if (t === "Published") l.reverse(); return { t, l, s: s[0] }; }).filter((g) => g.l.length), pics = await posters(shown.flatMap((g) => g.l.slice(0, 12)).map((c) => c.id));
  if (!all.length) return { main: <Blank icon={Clapperboard} title="No posts yet" action={<NewButton entity="content" defaults={{ client_id: row.id }} label="New post" />}>Add an idea or start making one. {who === "client" ? "The client" : who} approves it in the portal.</Blank> };
  return { main: shown.map(({ t, l, s }) => <Section flush key={t} title={t} mark={s} count={l.length} action={l.length > 12 && <More href={`/content?view=all&client=${row.id}`}>See all</More>}><Lines>{l.slice(0, 12).map((c) => { const who = lk.members?.[c.assignee_id as string]; return <li key={c.id} className="relative flex min-h-[42px] items-center gap-3 py-1.5 hover:bg-muted/60"><Cover title={String(c.title)} color={row.color as number} image={pics[c.id]?.image} className="w-6 rounded" /><Link href={`/content/${c.id}`} className="min-w-0 flex-1 truncate font-medium after:absolute after:inset-0">{String(c.title)}</Link><span className="max-sm:hidden"><Platforms of={c.platforms} /></span>{c.format ? <span className="max-sm:hidden"><Tag>{String(c.format)}</Tag></span> : null}<span className="w-24 shrink-0 text-right text-muted-foreground">{day(c)}</span>{who ? <Person name={who} /> : <span className="size-[22px]" />}</li>; })}</Lines></Section>) };
}

async function Work({ row, lk }: P): Parts {
  const [meetings, tasks] = await Promise.all([list("meetings", mine(row.id, "starts_at")), list("tasks", mine(row.id, "due_date", true))]), todo = tasks.filter((t) => t.status !== "Done"), done = tasks.length - todo.length, planned = meetings.some((x) => x.status === "Scheduled" && (!x.starts_at || String(x.starts_at) >= isoDay()));
  return { main: <>
    <Section flush title="Open tasks" mark="open" count={todo.length} action={<NewButton entity="tasks" defaults={{ client_id: row.id }} label="New task" variant="ghost" size="sm" goto="/tasks" />}><Lines>{todo.map((t) => { const late = t.due_date && String(t.due_date) < isoDay(); return <li key={t.id} className="flex min-h-[53px] items-center gap-3 py-2"><TaskCheck was={String(t.status) === "In progress" ? "In progress" : "Not started"} id={t.id} name={String(t.name)} done={false} /><div className="min-w-0 flex-1"><Link href={`/tasks?open=${t.id}`} className="font-medium hover:underline">{String(t.name)}</Link><div className={`text-[13px] leading-[18px] ${late ? "text-bad" : "text-faint"}`}>{[t.due_date ? (late ? `Late, was due ${ago(String(t.due_date))}` : `Due ${dueBy(String(t.due_date))}`) : "No date", t.priority === "High" && "high priority"].filter(Boolean).join(", ")}</div></div>{t.assignee_id ? <Person name={lk.members?.[t.assignee_id as string] ?? "?"} /> : null}</li>; })}{!todo.length && <li className="py-4 text-muted-foreground">Nothing to do here.</li>}{done > 0 && <li className="py-2.5 text-[13px] text-faint">{count(done, "task")} done</li>}</Lines></Section>
    <Section flush title="Meetings" count={meetings.length} action={<NewButton entity="meetings" defaults={{ client_id: row.id, type: "Monthly Review" }} label="Plan a meeting" variant="ghost" size="sm" goto="/meetings" />}><Lines>{!planned && <li className="py-2"><p className="font-medium">Nothing planned</p><p className="text-[13px] leading-[18px] text-faint">A monthly review with {first(row.contact_name as string, "them")} is a good next one.</p></li>}
      {meetings.map((x) => { const over = x.status !== "Scheduled" || (x.starts_at && String(x.starts_at) < isoDay()); return <li key={x.id} className="flex min-h-[53px] items-center gap-3 py-2"><div className="min-w-0 flex-1"><Link href={`/meetings?open=${x.id}`} className="font-medium hover:underline">{label(String(x.type))}</Link><div className="text-[13px] leading-[18px] text-faint">{x.starts_at ? <LocalWhen iso={String(x.starts_at)} /> : "No date yet"}</div>{x.notes ? <p className="mt-1 line-clamp-3 text-[13px] whitespace-pre-wrap text-muted-foreground">{String(x.notes)}</p> : null}</div>{over ? <Tag tone="neutral">{x.status === "Cancelled" ? "Cancelled" : "Done"}</Tag> : x.call_url ? <Button variant="outline" asChild><a href={String(x.call_url)} target="_blank" rel="noreferrer">Join call</a></Button> : null}</li>; })}</Lines></Section></> };
}

/** When the monthly invoice goes out next. */
function nextBill(row: Rec, remainderDay?: number | null) {
  if (row.stage !== "Closed - Active Client" || !row.monthly_retainer_cents || !row.invoice_paid_at) return null;
  const d = new Date(), today = d.getUTCDate();
  if (remainderDay) {
    const on = today < remainderDay ? remainderDay : ((row.billing_day as number) ?? 1);
    const monthAdd = today < remainderDay ? 0 : 1;
    return isoDay(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + monthAdd, on)));
  }
  const on = (row.billing_day as number) ?? Math.min(28, new Date(String(row.invoice_paid_at)).getUTCDate());
  return isoDay(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + (on <= today ? 1 : 0), on)));
}
async function Money({ row, m, lk }: P): Parts {
  const [contracts, invoices, costs] = await Promise.all([list("contracts", mine(row.id, "created_at")), m.isAdmin ? list("invoices", mine(row.id, "issued_on")) : [], m.isAdmin ? list("expenses", mine(row.id, "spent_on")) : []]), sum = (l: Rec[]) => l.reduce((a, r) => a + (r.amount_cents as number), 0);
  const k = contracts.find((c) => c.status !== "Cancelled") ?? contracts[0], open = contracts.find((c) => ["Preparing", "Sent"].includes(c.status as string)), terms = (k?.terms ?? {}) as Record<string, string | number>, paid = invoices.filter((i) => i.status === "Paid"), owed = invoices.filter((i) => ["Sent", "Overdue"].includes(i.status as string)), late = owed.filter((i) => i.status === "Overdue").length, plan = payPlan(k?.terms), next = nextBill(row, isSplit(plan) ? plan.remainder_day : null), nextAmount = isSplit(plan) ? splitRetainer(row.monthly_retainer_cents as number, plan.upfront_percent) : null;
  const nextValue = next ? plainMoney(nextAmount ? (Number(next.slice(8, 10)) === plan.remainder_day ? nextAmount.remainder : nextAmount.upfront) : (row.monthly_retainer_cents as number)) : "None planned";
  const table = <>{m.isAdmin && <Stats three><Stat label="Paid so far" value={plainMoney(sum(paid))} sub={[count(paid.length, "invoice"), costs.length && `${plainMoney(sum(costs))} in costs`].filter(Boolean).join(", ")} /><Stat label="Owed now" value={plainMoney(sum(owed))} sub={late ? `${count(late, "invoice")} late` : "nothing late"} /><Stat label="Next invoice" value={nextValue} sub={next ? `goes out ${shortDay(next)}` : "Starts after the first payment"} /></Stats>}
  </>, side = <>
      <Section title={open ? "Waiting for a signature" : terms.package ? `${terms.package} contract` : k ? "Contract" : "No contract yet"} action={k && !open && <Pill>{String(k.status)}</Pill>}>{open ? <ContractTracker key={open.id} id={open.id} initial={await loadTrack(m.agencyId, open.id)} isAdmin={m.isAdmin} brief /> : k ? <Facts><Fact label="Monthly">{plainMoney(k.monthly_retainer_cents as number)}</Fact><Fact label="Posts">{terms.posts_per_month ? `${terms.posts_per_month} a month` : null}</Fact><Fact label="Revisions">{terms.max_revisions != null ? `${terms.max_revisions} per post` : null}</Fact><Fact label="Signed">{k.signed_at ? `${shortDay(String(k.signed_at))}${k.signer_name ? `, by ${k.signer_name}` : ""}` : null}</Fact></Facts> : <Empty>Send one to agree on the package and price.</Empty>}
        <div className="mt-4 flex flex-wrap gap-2">{k && <Button variant="outline" asChild><Link href={`/contracts?open=${k.id}`}>View contract</Link></Button>}{m.isAdmin && !open && <SendContractButton clientId={row.id} variant={k ? "ghost" : "default"} label={contracts.some((c) => c.status === "Signed") ? "Send new contract" : "Send contract"} />}</div></Section>
      <Section title="Package"><Fields entity="clients" row={row} lookups={lk} w={92} keys={["package_id", "monthly_retainer_cents", "posts_per_month", "max_revisions", "platforms_count"]} names={{ monthly_retainer_cents: "Monthly", posts_per_month: "Posts", max_revisions: "Revisions", platforms_count: "Platforms" }} /></Section>
      <Section title="Billing"><Fields entity="clients" row={row} w={92} keys={["legal_name", "billing_email", "country", "start_date", "billing_day", ...(row.stripe_customer_id ? ["stripe_customer_id", "stripe_schedule_id"] : [])]} names={{ legal_name: "Legal name", billing_email: "Email", start_date: "Started", stripe_customer_id: "Stripe", stripe_schedule_id: "Schedule" }} /></Section>
      {m.isAdmin && !contracts.length && !invoices.length && <DeleteButton entity="clients" id={row.id} name={String(row.name)} back="/clients" />}</>;
  return { side, main: <>{table}{m.isAdmin ? <Group title="Invoices" count={invoices.length}>{invoices.length ? <Table label="Invoices" cols={[{ label: "Invoice" }, { label: "Date" }, { label: "Status" }, { label: "Amount", right: true }, { label: "", right: true }]} rows={invoices.map((i) => { const [text, tone] = sayInvoice(i), href = `/invoices?open=${i.id}`; return { key: i.id, cells: [<Link key="n" href={href} className="font-medium underline-offset-4 hover:underline">{String(i.name).includes("of 2") ? String(i.name).split(" · ").pop() : invoiceNo(i.name)}</Link>, <span key="d" className="whitespace-nowrap">{shortDay(i.issued_on as string)}</span>, <Pill key="s" tone={tone}>{text}</Pill>, <span key="a" className="text-foreground tabular-nums">{plainMoney(i.amount_cents as number)}</span>, <Button key="v" variant="ghost" asChild><Link href={href} aria-label={`View ${i.name}`}>View</Link></Button>] }; })} /> : <Blank icon={Wallet} title="No invoices yet" action={<InvoiceDialog clientId={row.id} variant="outline" />}>The first one goes out by itself when the contract is signed.</Blank>}</Group> : <Blank>Only admins see invoices.</Blank>}</> };
}

async function Brand({ row, lk }: P): Parts {
  const content = await list("content_items", mine(row.id, "created_at"), "id,title"), files = content.length ? await list("files", (q) => q.in("content_id", content.slice(0, 150).map((c) => c.id)).order("created_at", { ascending: false })) : [], shown = files.slice(0, 12), urls = await signedUrls(shown.map((f) => String(f.path)));
  return { side: <Section title="Files">{shown.length ? <ul className="space-y-2.5">{shown.map((f) => <li key={f.id}><a href={urls[String(f.path)]} target="_blank" rel="noreferrer" className="group flex items-center gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-xs text-faint">{(String(f.name).split(".").pop() ?? "").slice(0, 4).toUpperCase()}</span><span className="min-w-0"><span className="block truncate font-medium group-hover:underline">{String(f.name)}</span><span className="block truncate text-[13px] leading-[18px] text-faint">{content.find((c) => c.id === f.content_id)?.title as string}</span></span></a></li>)}</ul> : <div className="rounded-lg bg-muted px-4 py-10 text-center"><p className="font-medium">No files yet</p><p className="mt-1 text-[13px] text-faint">Files you add to this client&apos;s posts are listed here.</p></div>}</Section>,
    main: <Stack>
    <Section title="Brand"><Fields entity="clients" row={row} lookups={lk} w={118} keys={["brand_voice", "target_audience", "content_pillars", "topics_to_avoid", "competitors", "platforms", "handles", "posting_times", "website", "assets_location", "more_details"]} />
      <div className="mt-3.5 flex flex-wrap items-center gap-3 border-t pt-3.5 text-[13px] text-faint">{row.onboarding_filled_at ? <span>From the onboarding form {first(row.contact_name as string, "the client")} filled in on <LocalDay iso={String(row.onboarding_filled_at)} />.</span> : <><span>The onboarding form fills this in.</span><FormLink id={row.id} /></>}</div></Section>
    <Section title="From the first conversation"><Fields entity="clients" row={row} w={118} keys={["challenge", "notes", "source"]} names={{ challenge: "Challenge", notes: "Notes", source: "Found us on" }} /></Section>
  </Stack> };
}
async function FormLink({ id }: { id: string }) {
  const m = await requireMember(), { data } = await admin().from("clients").select("onboarding_token").eq("agency_id", m.agencyId).eq("id", id).single();
  return data ? <CopyButton label="Copy form link" text={`${env.appUrl}/onboarding/${data.onboarding_token}`} /> : null;
}

const MONEY = /^(invoice|contract)\./, POSTS = /^content\./, CALLS = /^meeting\./;
async function Activity({ row, m, events, show }: P): Parts {
  const id = row.id, base = `/clients/${id}?tab=activity`, who = first(row.contact_name as string, "The client");
  const [mails, content, meetings] = await Promise.all([m.isAdmin ? admin().from("email_log").select("id,subject,to_email,created_at").eq("agency_id", m.agencyId).eq("client_id", id).order("created_at", { ascending: false }).limit(60).then((r) => r.data ?? []) : [], list("content_items", mine(id, "created_at"), "id,title"), list("meetings", mine(id, "starts_at"))]);
  const reviews = content.length ? await list("content_reviews", (q) => q.in("content_id", content.slice(0, 150).map((c) => c.id)).order("created_at", { ascending: false })) : [], name = (x: unknown) => content.find((c) => c.id === x)?.title as string | undefined;
  type A = { k: string; at: string; t: string; d?: React.ReactNode; kind: string; tag: string };
  const TAG: Record<string, string> = { content: "Content", money: "Money", meetings: "Meetings", emails: "Emails" };
  const dates: A[] = events.length ? [] : ([["created_at", row.source ? `Lead arrived from ${row.source}` : "Lead arrived", "all", "Sales"], ["contract_sent_at", "Contract sent", "money", "Contract"], ["contract_signed_at", "Contract signed", "money", "Contract"], ["invoice_sent_at", "First invoice sent", "money", "Money"], ["invoice_paid_at", "First invoice paid", "money", "Money"], ["onboarding_filled_at", "Onboarding form filled in", "all", "Onboarding"], ["closed_at", "Became an active client", "all", "Onboarding"]] as const).filter(([k]) => row[k]).map(([k, t, kind, tag]) => ({ k, at: String(row[k]), t, kind, tag }));
  const items: A[] = [...dates, ...meetings.filter((x) => x.status !== "Cancelled" && x.starts_at && String(x.starts_at).slice(0, 10) <= isoDay()).map((x) => ({ k: x.id, at: String(x.starts_at), t: label(String(x.type)), kind: "meetings", tag: "Meetings" })), ...events.filter((e) => !["content.approved", "content.changes_requested"].includes(e.type)).map((e) => { const kind = MONEY.test(e.type) ? "money" : POSTS.test(e.type) ? "content" : CALLS.test(e.type) ? "meetings" : "all"; return { k: e.id, at: e.created_at, t: eventName(e.type), kind, tag: /^contract/.test(e.type) ? "Contract" : TAG[kind] ?? (/^onboarding|activated/.test(e.type) ? "Onboarding" : "Sales"),
      d: steps(e).length ? <ul>{steps(e).map((r) => <li key={r.handler}>{r.handler}{r.result ? `: ${r.result}` : ""}</li>)}</ul> : null }; }),
    ...reviews.map((r) => ({ k: r.id, at: String(r.created_at), t: r.decision === "approved" ? `${who} approved “${name(r.content_id)}”` : r.decision === "reply" ? `Your team answered about “${name(r.content_id)}”` : `${who} asked for a change on “${name(r.content_id)}”`, d: r.feedback as string | null, kind: "content", tag: "Content" })), ...mails.map((x) => ({ k: x.id, at: x.created_at, t: x.subject, d: `Email to ${x.to_email}`, kind: "emails", tag: "Emails" }))]
    .filter((x) => show === "all" || x.kind === show).sort((a, b) => b.at.localeCompare(a.at)), year = isoDay().slice(0, 4);
  return { main: <><div className="border-b px-3 py-2"><Chips label="Show" current={show === "all" ? base : `${base}&show=${show}`} items={[["all", "Everything"], ["content", "Content"], ...(m.isAdmin ? [["money", "Money"]] : []), ["meetings", "Meetings"], ...(m.isAdmin ? [["emails", "Emails"]] : [])].map(([k, l]) => ({ href: k === "all" ? base : `${base}&show=${k}`, label: l }))} /></div>
    {!items.length && <Blank title="Nothing here yet">Emails, posts, calls and payments show up here as they happen.</Blank>}
    {[...Map.groupBy(items, (x) => x.at.slice(0, 7))].map(([mo, l]) => <Section flush key={mo} title={monthName(mo, mo.startsWith(year) ? undefined : { month: "long", year: "numeric" })}><Lines>{l.map((x) => <li key={x.k} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-2.5 sm:flex-nowrap"><span className="w-36 shrink-0 text-[13px] text-faint"><LocalTime iso={x.at} short /></span><div className="min-w-0 flex-1"><div>{x.t}</div>{x.d && <div className="text-[13px] leading-[18px] whitespace-pre-wrap text-faint [overflow-wrap:anywhere]">{x.d}</div>}</div><Tag tone="neutral">{x.tag}</Tag></li>)}</Lines></Section>)}</> };
}

import { removeWebhook, testWebhook } from "@/app/actions/settings";
import { ActionButton, CopyButton, LocalTime } from "@/components/app/bits";
import { RetryButton } from "@/components/app/client-actions";
import { Empty, Lines, Logo, Rows } from "@/components/app/kit";
import { PageShell, Section } from "@/components/app/page";
import { AgencyForm, Integration, WebhookForm } from "@/components/app/settings-forms";
import { FacePicker } from "@/components/app/uploads";
import { Tag } from "@/components/app/tag";
import { DEFAULT_TEMPLATE } from "@/lib/contract-text";
import type { Search } from "@/lib/data";
import { EVENT_TYPES } from "@/lib/entities";
import { env } from "@/lib/env";
import { browserConfig } from "@/lib/files";
import { Button } from "@/components/ui/button";
import { eventName } from "@/lib/look";
import { requireMember } from "@/lib/session";
import { admin, must } from "@/lib/supabase/admin";

export const metadata = { title: "Settings" };
const Copyable = ({ label, value }: { label: string; value: string }) => <div><span className="text-[13px] font-medium">{label}</span><div className="mt-1 flex items-center gap-2"><code className="min-w-0 truncate rounded bg-muted px-2 py-1 text-xs">{value}</code><CopyButton text={value} /></div></div>;

export default async function Settings({ searchParams }: { searchParams: Search }) {
  const m = await requireMember("admin"), { view = "general", error } = await searchParams, db = admin();
  const a = must(await db.from("agencies").select("*").eq("id", m.agencyId).single());
  return (
    <PageShell title="Settings" area="settings" pad="narrow" current={view === "general" ? "/settings" : `/settings?view=${view}`} actions={view === "general" && <Button form="agency">Save changes</Button>}>
      {error && <p role="alert" className="rounded-xl bg-bad-soft px-4 py-3 text-bad">{String(error)}</p>}
      {view === "general" && <AgencyForm key={a.slug} logo={<FacePicker config={browserConfig()} what="agency" id={a.id} name={a.name} agencyId={a.id} has={!!a.logo_path}><Logo name={a.name} size={40} /></FacePicker>} bookingBase={`${env.appUrl}/book`} template={DEFAULT_TEMPLATE} a={{ name: a.name, slug: a.slug, cal_link: a.cal_link && `cal.com/${a.cal_link}`, payment_terms_days: a.payment_terms_days, sender_name: a.sender_name, sender_email: a.sender_email, reply_to: a.reply_to, contract_template: a.contract_template }} />}
      {view === "integrations" && <Integrations agencyId={a.id} token={a.webhook_token} />}
      {view === "webhooks" && <Webhooks agencyId={a.id} />}
      {view === "automations" && <Automations agencyId={a.id} />}
    </PageShell>
  );
}

async function Integrations({ agencyId, token }: { agencyId: string; token: string }) {
  const rows = must(await admin().from("integrations").select("provider,public_info").eq("agency_id", agencyId));
  const info = (p: string) => rows.find((r) => r.provider === p)?.public_info as Record<string, string> | undefined;
  const hook = (p: string) => `${env.appUrl}/api/webhooks/${p}/${token}`, local = !env.appUrl.startsWith("https://");
  const s = info("stripe"), d = info("documenso"), c = info("cal"), sl = info("slack"), r = info("resend");
  return <><p className="text-muted-foreground">Connect these once, and the steps between signing and publishing run on their own.</p><div data-box><Rows>
    <Integration provider="documenso" name="Documenso" what="Sends contracts for signature." connected={!!d} info={d?.url && `Running at ${d.url.replace(/^https?:\/\//, "")}.`} fields={[{ name: "url", label: "Documenso address", placeholder: "https://app.documenso.com", defaultValue: d?.url }, { name: "apiKey", label: "API token", secret: true }]}>
      {d ? <><p className="text-muted-foreground">In Documenso, add a webhook with this URL and secret for <b>document opened, completed, rejected and cancelled</b>. Without it, signatures don&apos;t reach the app.</p><Copyable label="Webhook URL" value={/^https?:\/\/localhost\b/.test(d.url) ? hook("documenso").replace("//localhost", "//host.docker.internal") : hook("documenso")} /><Copyable label="Secret" value={d.webhookSecret} /></>
        : <p className="text-muted-foreground">Create an API token in Documenso under <b>Team Settings → API Tokens</b>, and set it to never expire, or contracts stop sending when it does. No Documenso yet? You can run your own for free: see docs/DOCUMENSO.md. After saving, you&apos;ll get the webhook details to paste there.</p>}</Integration>
    <Integration provider="stripe" name="Stripe" what="Sends invoices, collects payments and bills every month." connected={!!s} info={s && `${[s.mode && `${s.mode[0].toUpperCase()}${s.mode.slice(1)} mode`, s.hint && `key ending in ${s.hint}`].filter(Boolean).join(", ")}.`} oauth={env.stripeConnect ? "/api/stripe/connect" : undefined}
      fields={[{ name: "apiKey", label: "Secret or restricted key", secret: true, hint: "Start with a test key (sk_test_ or rk_test_). A restricted key needs write access to Customers, Invoices, Products, Subscriptions and Webhook Endpoints." }, ...(local ? [{ name: "webhookSecret", label: "Webhook signing secret (whsec_…)", secret: true }] : [])]}>
      {local ? <Copyable label="This app runs on a local address, so forward Stripe's events with:" value={`stripe listen --forward-to ${hook("stripe")}`} /> : <p className="text-muted-foreground">The webhook is created in Stripe for you.</p>}</Integration>
    <Integration provider="cal" name="Cal.com" what="Booked calls become leads with a meeting." connected={!!c} info={c?.hint && `API key ending in ${c.hint}.`} fields={[{ name: "apiKey", label: "API key (cal_…)", secret: true, hint: "Needed so deleting or cancelling a call here also cancels it in Cal.com. Cal.com then removes it from Google Calendar. Create a key in Cal.com under Settings → Developer → API Keys." }]}>
      <p className="text-muted-foreground">In Cal.com, open <b>Settings → Developer → Webhooks</b>, add the URL and secret below, and select Booking created, rescheduled and cancelled. Add an API key as well if calls should disappear from Cal.com and Google Calendar when you delete or cancel them here.</p>
      {c && <><Copyable label="Subscriber URL" value={hook("cal")} /><Copyable label="Secret" value={c.webhookSecret} /></>}</Integration>
    <Integration provider="resend" name="Resend" what="Sends emails from your own domain." connected={!!r} info={r?.hint && `Key ending in ${r.hint}.`} fields={[{ name: "apiKey", label: "API key (re_…)", secret: true }]} />
    <Integration provider="slack" name="Slack" what="Creates a private channel for every new client. Optional." connected={!!sl} info={sl?.team && `Workspace: ${sl.team}.`} fields={[{ name: "botToken", label: "Bot token (xoxb-…)", secret: true }, { name: "inviteUserIds", label: "Slack member IDs to add to every channel", placeholder: "U0123ABC, U0456DEF", defaultValue: Array.isArray(sl?.inviteUserIds) ? (sl.inviteUserIds as string[]).join(", ") : "", hint: "In Slack: open a profile, then ⋮ → Copy member ID." }]}>
      <p className="text-muted-foreground">Create a Slack app at api.slack.com/apps with the bot scopes <code>groups:write</code> and <code>chat:write</code>, install it, and copy the bot token.</p></Integration>
  </Rows></div></>;
}

async function Webhooks({ agencyId }: { agencyId: string }) {
  const db = admin();
  const [hooks, log] = await Promise.all([db.from("webhook_endpoints").select("id,url,event_types,active").eq("agency_id", agencyId).order("created_at").then(must),
    db.from("webhook_deliveries").select("id,response_status,error,delivered_at,events(type,created_at),webhook_endpoints(url)").eq("agency_id", agencyId).limit(20).order("event_id").then(must)]);
  return <><div className="space-y-7">
    <Section title="Send events to your own tools"><p className="mb-3.5 text-muted-foreground">Works with Make, Zapier, n8n or your own code. Each request is signed; the README shows how to check it.</p><WebhookForm events={EVENT_TYPES} /></Section>
    <Section title="Your webhooks">{hooks.length ? <Lines>{hooks.map((h) => <li key={h.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"><div className="min-w-0 flex-1"><div className="truncate font-medium">{h.url}</div><div className="truncate text-[13px] leading-[18px] text-faint">{h.event_types.map(eventName).join(", ") || "All events"}</div></div>
      <span className="flex gap-1"><ActionButton size="sm" success="Test delivered" action={testWebhook.bind(null, h.id)}>Send test</ActionButton><ActionButton size="sm" variant="ghost" confirm="Events stop being sent to this address." action={removeWebhook.bind(null, h.id)}>Delete</ActionButton></span></li>)}</Lines> : <div className="rounded-lg bg-muted px-4 py-14 text-center"><p className="font-medium">No webhooks yet</p><p className="mt-0.5 text-[13px] text-faint">Add an address and it shows up here.</p></div>}</Section></div>
    {log.length > 0 && <Section title="Sent lately"><Lines>{log.map((l) => <li key={l.id} className="flex items-center gap-4 py-2.5"><span className="font-medium">{eventName(l.events?.type ?? "")}</span><span className="min-w-0 flex-1 truncate text-[13px] text-faint">{l.webhook_endpoints?.url}</span><Tag tone={l.delivered_at ? "good" : "bad"}>{l.delivered_at ? "Delivered" : "Failed"}</Tag></li>)}</Lines></Section>}
  </>;
}

const RUNS = [["meeting.booked", "Someone books a call", "The lead and the meeting are created"], ["contract.requested", "You send a contract", "It is emailed for signature, and the lead moves along"], ["contract.signed", "The contract is signed", "The first invoice is created and sent"], ["invoice.paid", "The first invoice is paid", "Welcome email, client portal, Slack channel and monthly billing start"],
  ["onboarding.submitted", "The onboarding form comes in", "The client page is filled in, and the client becomes active"], ["content.ready_for_review", "A post is ready for the client", "They get an email with a link to approve it"], ["content.changes_requested", "A client asks for changes", "The post moves back, and its owner gets a task"], ["content.scheduled", "A post is scheduled", "One post is made for every platform"]];
async function Automations({ agencyId }: { agencyId: string }) {
  const q = () => admin().from("events").select("id,type,status,error,attempts,created_at,clients(name),event_runs(handler,result)").eq("agency_id", agencyId).order("created_at", { ascending: false });
  const [recent, failed, last] = await Promise.all([q().limit(60).then(must), q().eq("status", "failed").limit(20).then(must), Promise.all(RUNS.map(([t]) => admin().from("events").select("created_at").eq("agency_id", agencyId).eq("type", t).order("created_at", { ascending: false }).limit(1).then((r) => r.data?.[0]?.created_at)))]);
  return <><p className="text-muted-foreground">What happens by itself, in the order it happens.</p>
    {failed.map((e) => <div key={e.id} className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-bad-line bg-bad-soft px-5 py-4"><div className="min-w-0 flex-1"><p className="font-medium">{eventName(e.type)}{e.clients ? `, ${e.clients.name}` : ""}: one step didn&apos;t run</p><p className="whitespace-pre-wrap text-muted-foreground [overflow-wrap:anywhere]">{e.error}</p></div><RetryButton id={e.id} /></div>)}
    <div data-box><Rows>{RUNS.map(([t, w, d], i) => <li key={t} className="grid gap-x-4 gap-y-0.5 px-4 py-[11px] md:grid-cols-[195px_1fr_140px]"><span className="font-medium">{w}</span><span className="text-muted-foreground">{d}</span><span className="text-[13px] text-faint md:text-right">{last[i] ? <LocalTime iso={last[i]} short /> : "Not yet"}</span></li>)}</Rows></div>
    <Section title="What ran lately">{recent.length ? <Lines>{recent.map((e) => <li key={e.id} className="py-3"><div className="flex flex-wrap items-center gap-2.5"><span className="font-medium">{eventName(e.type)}</span>{e.status !== "done" && <Tag>{e.status}</Tag>}<span className="text-muted-foreground">{e.clients?.name}</span><span className="ml-auto text-[13px] text-faint"><LocalTime iso={e.created_at} short /></span>{(e.status === "failed" || (e.status === "pending" && e.attempts > 0)) && <RetryButton id={e.id} />}</div>
      {e.error && e.status !== "done" && <p className="mt-1 text-[13px] whitespace-pre-wrap text-bad [overflow-wrap:anywhere]">{e.error}</p>}
      <ul className="text-[13px] leading-[18px] text-muted-foreground">{e.event_runs.filter((r) => r.handler !== "Outgoing webhooks" || r.result).map((r) => <li key={r.handler}>{r.handler}{r.result ? `: ${r.result}` : ""}</li>)}</ul></li>)}</Lines> : <Empty>Nothing has run yet.</Empty>}</Section>
  </>;
}

"use client";

import { useState, type ReactNode } from "react";
import { addWebhook, connect, disconnect, inviteMember, saveAgency, saveWelcome, testWelcome } from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { contractText, type Terms } from "@/lib/contract-text";
import type { Provider } from "@/lib/integrations";
import { eventName } from "@/lib/look";
import { ActionButton, CopyButton, useAction } from "./bits";
import { ContractBody } from "./contract-body";
import { Logo } from "./kit";
import { Section } from "./page";
import { Pill } from "./tag";

const SELECT = "h-9 w-full rounded-lg border border-input bg-card px-3";
const values = (f: HTMLFormElement) => Object.fromEntries([...new FormData(f)].map(([k, v]) => [k, String(v)]));
function F({ name, label, hint, area, ...p }: { name: string; label: string; hint?: string; area?: boolean } & React.ComponentProps<typeof Input>) {
  return <div className="space-y-1.5"><Label htmlFor={`s-${name}`}>{label}</Label>{area ? <Textarea id={`s-${name}`} name={name} defaultValue={p.defaultValue} placeholder={p.placeholder} className="max-h-96" /> : <Input id={`s-${name}`} name={name} {...p} />}{hint && <p className="text-xs text-faint">{hint}</p>}</div>;
}

export function InviteDialog({ canAddAdmin }: { canAddAdmin: boolean }) {
  const { pending, run } = useAction(), [open, setOpen] = useState(false);
  return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Button>Invite someone</Button></DialogTrigger><DialogContent><DialogHeader><DialogTitle>Invite someone</DialogTitle><DialogDescription>They get an email with a link to log in.</DialogDescription></DialogHeader>
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget; run(() => inviteMember(values(f)), { success: "Invite sent", then: () => setOpen(false) }); }}>
      <F name="name" label="Name" required /><F name="email" type="email" label="Email" required />
      <div className="space-y-1.5"><Label htmlFor="s-role">Role</Label><select id="s-role" name="role" className={SELECT}><option value="member">Member: clients and content</option>{canAddAdmin && <option value="admin">Admin: also money and settings</option>}</select></div>
      <div className="flex justify-end"><Button disabled={pending}>Send invite</Button></div></form></DialogContent></Dialog>;
}

/** The words in the template, filled in with an example client. */
const SAMPLE: Terms = { agency: "", client: "Brightwave Studio", legal_name: "Brightwave Studio LLC", country: "United States", package: "Scale", monthly_retainer_cents: 550000, posts_per_month: 40, max_revisions: 3, platforms_count: 5, start_date: new Date().toISOString().slice(0, 10), billing_day: null, payment_terms_days: 7 };
/** One line of a settings box: what it is on the left, the field on the right. */
const Row = ({ name, label, hint, children, ...p }: { name: string; label: string; hint?: ReactNode; children?: ReactNode } & Omit<React.ComponentProps<typeof Input>, "children">) => <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3"><div className="min-w-0 flex-1 basis-56"><Label htmlFor={`s-${name}`}>{label}</Label>{hint && <p className="mt-0.5 text-[13px] leading-[18px] text-faint [overflow-wrap:anywhere]">{hint}</p>}</div>{children ?? <Input id={`s-${name}`} name={name} className="w-full sm:w-[280px]" {...p} />}</div>;
export function AgencyForm({ a, bookingBase, template, logo }: { a: Record<string, string | number | null>; bookingBase: string; template: string; logo: ReactNode }) {
  const { run } = useAction(), d = (k: string) => a[k] ?? "", [text, setText] = useState(String(d("contract_template") || template));
  return <form id="agency" className="space-y-8" onSubmit={(e) => { e.preventDefault(); const v = values(e.currentTarget); run(() => saveAgency(v), { success: "Saved" }); }}>
    <Section title="Your agency"><div data-box className="divide-y"><Row name="logo" label="Logo" hint="Clients see it on their portal, contracts and forms.">{logo}</Row><Row name="name" label="Agency name" required defaultValue={d("name")} /><Row name="slug" label="Booking page address" required defaultValue={d("slug")} hint={`${bookingBase}/${d("slug")}`} />
      <Row name="cal_link" label="Cal.com link" defaultValue={d("cal_link")} placeholder="cal.com/you/discovery" hint="Shown on your booking page. Without it, the page shows a short form." /></div></Section>
    <Section title="Emails to clients"><div data-box className="divide-y"><Row name="sender_name" label="Sender name" defaultValue={d("sender_name")} hint="Shown as the From name. Leave empty to use the agency name." /><Row name="sender_email" type="email" label="Sender address" defaultValue={d("sender_email")} hint="Used once Resend is connected. The domain must be verified there." /><Row name="reply_to" type="email" label="Reply-to address" defaultValue={d("reply_to")} hint="Replies go here. Use an inbox you read. Leave empty to use EMAIL_REPLY_TO." /></div></Section>
    <Section title="Invoices"><div data-box><Row name="payment_terms_days" type="number" min={0} max={90} label="Payment is due after (days)" required defaultValue={d("payment_terms_days")} /></div></Section>
    <Section title="Contract template" action={<Dialog><DialogTrigger asChild><Button type="button" variant="outline">Preview</Button></DialogTrigger><DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-[680px]"><DialogHeader><DialogTitle>Retainer Agreement</DialogTitle><DialogDescription>Filled in for an example client.</DialogDescription></DialogHeader><ContractBody text={contractText(text, { ...SAMPLE, agency: String(d("name")), payment_terms_days: Number(d("payment_terms_days")) || 0 })} /></DialogContent></Dialog>}>
      <p className="mb-3 text-[13px] leading-[18px] text-faint">Words in {"{{brackets}}"} are filled in from the client. Start a heading with #. Have a lawyer check the text before you use it.</p>
      <Textarea aria-label="Text of the contract" name="contract_template" value={text} onChange={(e) => setText(e.target.value)} className="max-h-[640px] min-h-96 p-4" /></Section></form>;
}

export function WelcomeForm({ agency, message, from, user }: { agency: string; message: string; from: string; user: string }) {
  const { pending, run } = useAction(), [text, setText] = useState(message);
  return <><p className="text-muted-foreground">Sent to every new client as soon as the first invoice is paid.</p><div className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,9fr)]">
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); run(() => saveWelcome(text), { success: "Saved" }); }}>
      <div className="space-y-1.5"><Label htmlFor="welcome">Message</Label><Textarea id="welcome" value={text} onChange={(e) => setText(e.target.value)} placeholder={HELLO} className="min-h-28" /></div>
      <div className="space-y-1"><div className="text-[13px] leading-[18px] font-medium">Sent from</div><p className="text-muted-foreground">{from}</p></div><div className="flex gap-2"><Button disabled={pending}>Save</Button><Button type="button" variant="outline" disabled={pending} onClick={() => run(() => testWelcome(text), { success: "Test sent to you" })}>Send me a test</Button></div></form>
    <div className="rounded-xl bg-muted p-4 sm:p-10"><div aria-label="Preview" role="group" className="mx-auto max-w-[520px] space-y-3.5 rounded-xl border bg-card p-6 shadow-raised sm:p-9"><Logo name={agency} /><p className="text-[22px] leading-7 font-semibold tracking-[-0.015em]">Welcome on board, {user}!</p><p className="whitespace-pre-wrap text-muted-foreground">{text || HELLO}</p><div><p className="font-medium">1. Fill in the onboarding form</p><p className="text-muted-foreground">It takes about 20 minutes, and everything we make for you builds on it.</p></div><Button asChild><span>Fill in the form</span></Button><div><p className="font-medium">2. Open your client portal</p><p className="text-muted-foreground">You&apos;ll approve content and follow your results there.</p></div><Button variant="outline" asChild><span>Open the portal</span></Button><p className="border-t pt-4 text-[13px] text-faint">{agency}</p></div></div></div></>;
}
const HELLO = "Thanks for your payment. We're excited to start working with you. Here are your next steps.";

export function Integration({ provider, name, what, connected, info, fields = [], children, oauth }: { provider: Provider; name: string; what: string; connected: boolean; info?: string; fields?: { name: string; label: string; hint?: string; secret?: boolean; placeholder?: string; defaultValue?: string }[]; children?: ReactNode; oauth?: string }) {
  const [open, setOpen] = useState(false), { pending, run } = useAction();
  return <li className="px-4 py-3">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-3"><span aria-hidden className="grid size-9 place-items-center rounded-lg bg-muted text-[13px] font-medium">{name[0]}</span><div className="min-w-48 flex-1"><h3 className="font-medium">{name}</h3><p className="text-[13px] leading-[18px] text-muted-foreground">{what}{info && ` ${info}`}</p></div>{connected && <Pill tone="good">Connected</Pill>}
      <div>{oauth && !connected ? <Button variant="outline" asChild><a href={oauth}>Connect with {name}</a></Button> : <Button variant={connected ? "outline" : "outline"} aria-expanded={open} onClick={() => setOpen(!open)}>{connected ? "Manage" : "Connect"}</Button>}</div></div>
    {open && <div className="mt-4 space-y-4 border-t pt-4">{children}
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const v = values(e.currentTarget); run(() => connect(provider, v), { success: `${name} connected`, then: () => provider !== "cal" && provider !== "documenso" && setOpen(false) }); }}>
        {fields.map(({ secret, ...f }) => <F key={f.name} {...f} type={secret ? "password" : "text"} autoComplete="off" placeholder={f.placeholder ?? (connected && secret ? "Saved. Leave empty to keep it." : undefined)} />)}
        <div className="flex gap-2">{!(provider === "cal" && connected) && <Button disabled={pending}>{pending ? "Checking" : provider === "cal" ? "Create webhook secret" : "Save and test"}</Button>}{connected && <ActionButton variant="ghost" confirm={`Automations that use ${name} stop working until you connect it again.`} action={() => disconnect(provider)}>Disconnect</ActionButton>}</div></form></div>}
  </li>;
}

export function WebhookForm({ events }: { events: readonly string[] }) {
  const { pending, run } = useAction(), [secret, setSecret] = useState(""), [some, setSome] = useState(false);
  return <form className="space-y-3.5" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget, d = new FormData(f); run(() => addWebhook(String(d.get("url")), d.getAll("events").map(String)), { success: "Webhook added", then: (s) => { setSecret(s ?? ""); setSome(false); f.reset(); } }); }}>
    <F name="url" label="Web address" required placeholder="https://hook.eu2.make.com/abc" />
    <div className="space-y-1.5"><Label htmlFor="s-which">Which events</Label><select id="s-which" value={some ? "some" : "all"} onChange={(e) => setSome(e.target.value === "some")} className={SELECT}><option value="all">All events</option><option value="some">Only the ones I pick</option></select></div>
    {some && <div className="grid gap-2 sm:grid-cols-2">{events.map((e) => <label key={e} className="flex items-center gap-2 text-[13px]"><input type="checkbox" name="events" value={e} />{eventName(e)}</label>)}</div>}
    <Button disabled={pending}>Add webhook</Button>
    {secret && <p className="flex flex-wrap items-center gap-2 rounded-lg bg-muted p-3 text-[13px]">Signing secret, shown only once: <code className="break-all">{secret}</code><CopyButton text={secret} /></p>}</form>;
}

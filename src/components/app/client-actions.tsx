"use client";

import { useEffect, useState } from "react";
import { createInvoice } from "@/app/actions/sales";
import { addPortalUser, removePortalUser, retryEvent } from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CURRENCY } from "@/lib/format";
import { ActionButton, CopyButton, useAction } from "./bits";
import { useOptions } from "./options";

const values = (f: HTMLFormElement) => Object.fromEntries([...new FormData(f)].map(([k, v]) => [k, String(v)]));
const F = ({ name, label, hint, ...p }: { name: string; label: string; hint?: string } & React.ComponentProps<typeof Input>) => (
  <div className="space-y-1.5"><Label htmlFor={`f-${name}`}>{label}</Label><Input id={`f-${name}`} name={name} {...p} />{hint && <p className="text-xs text-faint">{hint}</p>}</div>);

type Sent = { status: string; hosted_url: string | null; email: string | null; problem: string | null };
/** Without a client, you also pick who the invoice is for. Shows the payment link once it's sent. */
export function InvoiceDialog({ clientId, variant = "default", control }: { clientId?: string; variant?: "default" | "outline"; control?: { open: boolean; onOpenChange: (open: boolean) => void } }) {
  const [own, setOwn] = useState(false), open = control?.open ?? own, setOpen = control?.onOpenChange ?? setOwn, [client, setClient] = useState(clientId ?? ""), [id, setId] = useState<string | null>(null), [sent, setSent] = useState<Sent | null>(null), { pending, run } = useAction(), { data, error } = useOptions(open), c = data?.clients.find((x) => x.id === client);
  useEffect(() => {
    if (!id || (sent && sent.status !== "Preparing")) return;
    const t = setInterval(() => void fetch(`/api/invoices/${id}`).then((r) => (r.ok ? r.json() : null)).then((r: Sent | null) => { if (r) setSent(r); }, () => {}), 1500);
    return () => clearInterval(t);
  }, [id, sent]);
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) { setId(null); setSent(null); setClient(clientId ?? ""); } }}>
      {!control && <DialogTrigger asChild><Button variant={variant}>New invoice</Button></DialogTrigger>}
      <DialogContent><DialogHeader><DialogTitle>{id ? "Invoice" : "New invoice"}</DialogTitle><DialogDescription>{id ? "You get a notification when it's paid." : "For one-off work. The monthly retainer is invoiced automatically."}</DialogDescription></DialogHeader>
        {id ? <div className="space-y-4" role="status">{sent?.problem ? <p className="rounded-xl bg-bad-soft px-4 py-3 whitespace-pre-wrap">It couldn&apos;t be sent yet. {sent.problem}</p> : !sent || sent.status === "Preparing" ? <p className="text-muted-foreground">Sending the invoice.</p>
            : <><p>Sent{sent.email ? ` to ${sent.email}` : ""}.</p>{sent.hosted_url && <div className="flex items-center gap-2"><a href={sent.hosted_url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate rounded-lg border border-input px-3 py-2 text-[13px] hover:underline">{sent.hosted_url.replace(/^https?:\/\//, "")}</a><CopyButton size="default" label="Copy link" text={sent.hosted_url} /></div>}</>}
            <div className="flex justify-end"><Button onClick={() => setOpen(false)}>Done</Button></div></div>
        : error ? <p role="alert" className="text-bad">This didn&apos;t load. Close it and try again.</p> : !data ? <p role="status" className="py-6 text-muted-foreground">Loading.</p>
        : <form key={client} className="space-y-4" onSubmit={(e) => { e.preventDefault(); const v = values(e.currentTarget); run(() => createInvoice(client, v.description, v.amount, v.email), { then: (x) => { if (x) setId(x); } }); }}>
          {!clientId && <div className="space-y-1.5"><Label htmlFor="f-client">Client</Label><select id="f-client" required value={client} onChange={(e) => setClient(e.target.value)} className="h-10 w-full rounded-lg border border-input bg-card px-3"><option value="" disabled>Pick a client</option>{data.clients.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>}
          <F name="email" type="email" label="Send to" required defaultValue={c?.billing_email ?? c?.email ?? ""} />
          <F name="description" label="What is it for?" required placeholder="Extra video shoot" /><F name="amount" label={`Amount (${CURRENCY})`} required inputMode="decimal" placeholder="500.00" />
          <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={pending}>Send invoice</Button></div></form>}</DialogContent>
    </Dialog>
  );
}

/** Gives the client's own address access to the portal and emails the invite. */
export const InviteButton = ({ clientId, email }: { clientId: string; email: string }) => <ActionButton success="Invite sent" title="Give access to the portal?" confirm={`${email} gets an email with a link to the portal.`} action={() => addPortalUser(clientId, email)}>Give access</ActionButton>;

export function PortalAccess({ clientId, users, url }: { clientId: string; users: { id: string; email: string }[]; url: string }) {
  const { pending, run } = useAction();
  return (
    <div className="space-y-2.5">
      {users.map((u) => <div key={u.id} className="flex items-center justify-between"><span className="min-w-0 truncate">{u.email}</span><ActionButton size="xs" variant="ghost" confirm={`${u.email} will no longer be able to open the portal.`} action={() => removePortalUser(u.id)}>Remove</ActionButton></div>)}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget; run(() => addPortalUser(clientId, values(f).email), { success: "Invite sent", then: () => f.reset() }); }}>
        <Input name="email" type="email" required placeholder="client@company.com" aria-label="Email to invite" className="h-9" /><Button variant="outline" disabled={pending}>Invite</Button></form>
      <CopyButton text={url} size="sm" label="Copy portal link" />
    </div>
  );
}
export const RetryButton = ({ id }: { id: string }) => <ActionButton size="xs" action={() => retryEvent(id)}>Retry</ActionButton>;

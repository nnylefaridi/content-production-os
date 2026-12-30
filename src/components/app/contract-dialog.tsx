"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { sendContract, type ContractForm } from "@/app/actions/sales";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { payPlan } from "@/lib/billing";
import { contractText } from "@/lib/contract-text";
import { plainMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useAction } from "./bits";
import { ContractBody } from "./contract-body";
import { ContractTracker } from "./contract-tracker";
import { useOptions, type ClientOption, type Options } from "./options";

const OPEN = "open-contract";
export const openContract = (clientId = "") => window.dispatchEvent(new CustomEvent(OPEN, { detail: clientId }));
/** Opens the contract pop-up from anywhere. Without a client, you pick one or add a new one inside it. */
export const SendContractButton = ({ clientId = "", label = "Send contract", variant = "default" }: { clientId?: string; label?: string; variant?: "default" | "outline" | "ghost" | "soft" }) =>
  <Button variant={variant} onClick={() => openContract(clientId)}>{label}</Button>;

/** Lives in the layout, so the pop-up stays open while the page behind it moves to the next step. */
export function ContractHost() {
  const [open, setOpen] = useState(false), [client, setClient] = useState(""), [sent, setSent] = useState<{ id: string; name: string } | null>(null), { data, error } = useOptions(open);
  useEffect(() => {
    const on = (e: Event) => { setClient((e as CustomEvent<string>).detail); setSent(null); setOpen(true); };
    addEventListener(OPEN, on); return () => removeEventListener(OPEN, on);
  }, []);
  const running = sent?.id ?? data?.open.find((c) => c.client_id === client)?.id, name = sent?.name ?? data?.clients.find((c) => c.id === client)?.name;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent onInteractOutside={(e) => { if (!running) e.preventDefault(); }} className={running ? "max-h-[88vh] overflow-y-auto sm:max-w-[560px]" : "max-h-[92vh] grid-rows-[auto_minmax(0,1fr)] overflow-hidden sm:max-w-[980px]"}>
        <DialogHeader><DialogTitle>{running ? name ? `Contract for ${name}` : "Contract" : "Send contract"}</DialogTitle>
          <DialogDescription>{running ? "This updates by itself. You also get a notification when they open it and when they sign." : "Check the details, then send. The preview is exactly what they'll read."}</DialogDescription></DialogHeader>
        {error ? <p role="alert" className="text-bad">This didn&apos;t load. Close it and try again.</p> : running ? <ContractTracker key={running} id={running} isAdmin={data?.isAdmin ?? true} /> : !data ? <p role="status" className="py-10 text-muted-foreground">Loading.</p>
          : <Form key={client} close={() => setOpen(false)} o={data} client={client} pick={setClient} sent={(id, name) => setSent({ id, name })} />}
      </DialogContent>
    </Dialog>
  );
}

const cents = (n: number | null | undefined) => (n ? plainMoney(n) : ""), num = (n: number | null | undefined) => (n == null ? "" : String(n));
const start = (c?: ClientOption): ContractForm => ({ client: c?.id ?? "", new_name: "", contact_name: c?.contact_name ?? "", email: c?.email ?? "", package_id: c?.package_id ?? "", monthly_retainer_cents: cents(c?.monthly_retainer_cents), posts_per_month: num(c?.posts_per_month), max_revisions: num(c?.max_revisions), platforms_count: num(c?.platforms_count),
  legal_name: c?.legal_name || c?.name || "", billing_email: c?.billing_email ?? "", country: c?.country ?? "", start_date: c?.start_date ?? new Date().toISOString().slice(0, 10), billing_day: num(c?.billing_day), extra: "" });
const select = "h-9 w-full rounded-lg border border-input bg-popover px-3 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25", two = "grid gap-3 sm:grid-cols-2";

function Form({ o, client, pick, sent, close }: { close: () => void; o: Options; client: string; pick: (id: string) => void; sent: (id: string, name: string) => void }) {
  const known = o.clients.find((c) => c.id === client), [f, set] = useState<ContractForm>(() => ({ ...start(known), client })), { pending, run } = useAction(), [more, setMore] = useState(false);
  const F = (k: keyof ContractForm, label: string, p: React.ComponentProps<typeof Input> = {}, hint?: string) => <div className="min-w-0 space-y-1.5"><Label htmlFor={`k-${k}`}>{label}</Label><Input id={`k-${k}`} className="h-9" value={f[k]} onChange={(e) => set({ ...f, [k]: e.target.value })} {...p} />{hint && <p className="text-xs text-faint">{hint}</p>}</div>;
  const pack = (id: string) => { const p = o.packages.find((x) => x.id === id); set({ ...f, package_id: id, ...(p ? { monthly_retainer_cents: cents(p.monthly_retainer_cents), posts_per_month: num(p.posts_per_month), max_revisions: num(p.max_revisions), platforms_count: num(p.platforms_count) } : {}) }); };
  const base = o.packages.find((p) => p.id === f.package_id), money = Math.round(Number(f.monthly_retainer_cents.replace(/[$,\s]/g, "")) * 100) || 0;
  const changed = base && (money !== base.monthly_retainer_cents || Number(f.posts_per_month) !== base.posts_per_month || Number(f.max_revisions) !== base.max_revisions || Number(f.platforms_count) !== base.platforms_count);
  const blank = "________", name = known?.name || f.new_name || blank;
  const plan = payPlan(base ?? {});
  const text = contractText(o.agency.template, { agency: o.agency.name, client: name, legal_name: f.legal_name || blank, country: f.country || blank, package: base?.name ?? "Custom", monthly_retainer_cents: money, posts_per_month: Number(f.posts_per_month) || 0, max_revisions: Number(f.max_revisions) || 0, platforms_count: Number(f.platforms_count) || 0, start_date: /^\d{4}-\d{2}-\d{2}$/.test(f.start_date) ? f.start_date : new Date().toISOString().slice(0, 10), billing_day: Number(f.billing_day) || null, payment_terms_days: o.agency.terms, upfront_percent: plan.upfront_percent, remainder_day: plan.remainder_day }, f.extra);
  return (
    <form className="flex min-h-0 flex-col gap-5 overflow-y-auto lg:overflow-hidden" onInvalidCapture={() => setMore(true)} onSubmit={(e) => { e.preventDefault(); run(() => sendContract(f), { then: (id) => { if (id) sent(id, name); } }); }}>
      <div className="grid gap-5 lg:min-h-0 lg:flex-1 lg:grid-cols-[4fr_5fr]">
        <div className="space-y-3.5 px-0.5 pb-1 lg:min-h-0 lg:overflow-y-auto lg:pr-2">
          {o.missing.length > 0 && <p role="alert" className="rounded-lg bg-warn-soft px-4 py-3 text-warn">Before you can send, connect {o.missing.join(" and ")}. <Link href="/settings?view=integrations" className="underline">Open Settings</Link></p>}
          <div className="space-y-1.5"><Label htmlFor="k-client">Client</Label><select id="k-client" required value={client} onChange={(e) => pick(e.target.value)} className={select}><option value="" disabled>Pick a client</option><option value="new">New client</option>{o.clients.filter((c) => !["Lost", "Inactive"].includes(c.stage) || c.id === client).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          {client === "new" && F("new_name", "Client name", { required: true, autoFocus: true })}
          {F("email", "Send to", { type: "email", required: true })}
          <div className="space-y-1.5"><Label htmlFor="k-package">Package</Label><select id="k-package" value={f.package_id} onChange={(e) => pack(e.target.value)} className={select}><option value="">Custom</option>{o.packages.map((p) => <option key={p.id} value={p.id}>{p.name}, ${(p.monthly_retainer_cents / 100).toLocaleString("en-US")} a month</option>)}</select></div>
          <div className={two}>{F("monthly_retainer_cents", "Monthly price", { required: true, inputMode: "decimal", placeholder: "$3,000" })}{F("start_date", "Start date", { type: "date", required: true })}{F("legal_name", "Legal name", { required: true })}{F("country", "Country", { required: true })}</div>
          {changed && <p className="text-[13px] text-faint">Only this client gets these numbers. The {base.name} package stays the same. <button type="button" className="text-brand hover:underline" onClick={() => pack(base.id)}>Undo</button></p>}
          <button type="button" aria-expanded={more} aria-controls="k-more" onClick={() => setMore(!more)} className="flex items-center gap-1.5 py-1 text-[13px] font-medium text-muted-foreground hover:text-foreground"><ChevronDown aria-hidden className={cn("size-4 transition-transform", !more && "-rotate-90")} />Posts, billing and extra terms</button>
          <div id="k-more" hidden={!more} className="space-y-3.5">
            <div className={two}>{F("posts_per_month", "Posts a month", { required: true, type: "number", min: 0 })}{F("platforms_count", "Platforms", { required: true, type: "number", min: 0 })}{F("max_revisions", "Revisions per post", { required: true, type: "number", min: 0 })}{F("billing_day", "Billing day", { type: "number", min: 1, max: 28 }, "1 to 28. Empty: a month after they first pay.")}{F("contact_name", "Contact name")}{F("billing_email", "Billing email", { type: "email", placeholder: f.email || "Same as above" })}</div>
            <div className="space-y-1.5"><Label htmlFor="k-extra">Additional terms (optional)</Label><textarea id="k-extra" value={f.extra} maxLength={5000} onChange={(e) => set({ ...f, extra: e.target.value })} rows={3} placeholder="Anything you agreed with this client that isn't in your template" className={cn(select, "h-auto py-2")} /></div></div>
        </div>
        <section aria-label="Preview" className="rounded-xl bg-muted p-5 lg:min-h-0 lg:overflow-y-auto"><div className="border bg-card px-6 py-6 shadow-raised"><h3 className="mb-4 text-base leading-6 font-semibold">Retainer Agreement</h3><ContractBody text={text} className="text-[13px] leading-[18px] [&_h2]:pt-1.5" /></div></section>
      </div>
      <div className="flex items-center justify-end gap-2"><p className="mr-auto min-w-0 text-[13px] text-faint max-sm:hidden">When they sign, the first invoice goes out on its own.</p><Button type="button" variant="ghost" onClick={close}>Cancel</Button><Button disabled={pending || !client || o.missing.length > 0}>{pending ? "Sending" : "Send contract"}</Button></div>
    </form>
  );
}

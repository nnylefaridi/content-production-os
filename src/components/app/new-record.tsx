"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { createRecord } from "@/app/actions/records";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { entity as get, type EntityKey, type Field } from "@/lib/entities";
import { CURRENCY } from "@/lib/format";
import { label as plain } from "@/lib/look";
import { cn } from "@/lib/utils";
import { useAction, useOpen } from "./bits";
import { useOptions, type Options } from "./options";
import { ScheduleDialog } from "./schedule";

type Form = { title: string; text?: string; fields: string[]; start?: Record<string, unknown>; names?: Record<string, string>; hints?: Record<string, string>; options?: Record<string, string[]>; then: "page" | "panel" | "stay" };
/** What each pop-up asks for: only what you know at that moment. The rest can be filled in later. */
const FORMS: Partial<Record<EntityKey, Form>> = {
  clients: { title: "Add someone", text: "For people who didn't come in through your booking page.", then: "page", start: { stage: "Lead Captured" }, options: { stage: ["Lead Captured", "Qualified", "Closed - Active Client"] },
    fields: ["name", "stage", "contact_name", "email", "source", "owner_id", "challenge", "notes"], names: { name: "Business name", stage: "Where are they now?", contact_name: "Contact name", source: "Found us on", challenge: "Biggest challenge", notes: "Notes" } },
  content: { title: "New post", then: "page", start: { status: "Idea", platforms: [] }, options: { status: ["Idea", "In Production"] }, fields: ["title", "client_id", "status", "platforms", "format", "publish_date", "assignee_id", "description"], names: { title: "Title", status: "Start as", assignee_id: "Who makes it", description: "What it's about" } },
  tasks: { title: "New task", then: "stay", start: { priority: "Medium" }, fields: ["name", "assignee_id", "due_date", "priority", "client_id", "notes"], names: { name: "What needs doing?", assignee_id: "Who does it", due_date: "Due" } },
  posts: { title: "Add a post", text: "For posts that didn't go through your content board.", then: "stay", start: { status: "Published", platform: "Instagram" }, fields: ["name", "client_id", "platform", "status", "publish_date", "url", "impressions", "likes", "comments", "shares"], names: { name: "Title", publish_date: "Date", url: "Link to the post" } },
  packages: { title: "New package", text: "You can still change the numbers for one client when you send their contract.", then: "stay", start: { upfront_percent: "100" }, fields: ["name", "monthly_retainer_cents", "posts_per_month", "platforms_count", "max_revisions", "upfront_percent", "remainder_day", "description"], names: { name: "Name", monthly_retainer_cents: `Monthly price (${CURRENCY})`, posts_per_month: "Posts a month", max_revisions: "Revisions per post", upfront_percent: "Due up front (%)", remainder_day: "Remainder on day" }, hints: { upfront_percent: "100 means the full month is invoiced at once.", remainder_day: "Day of the billing month for the rest. Leave empty when 100% is due up front." } },
  sops: { title: "New SOP", text: "Write the steps after this.", then: "panel", fields: ["name", "department", "purpose"], names: { name: "Name", purpose: "What it's for" } },
  expenses: { title: "Add an expense", text: "You can add the receipt next.", then: "panel", start: { spent_on: "today" }, fields: ["name", "amount_cents", "spent_on", "client_id"], names: { name: "What was it?", amount_cents: `Amount (${CURRENCY})`, client_id: "For a client (optional)" } },
  subscriptions: { title: "Add a subscription", then: "stay", start: { billing: "months", billing_interval: "1" }, fields: ["name", "cost_cents", "billing", "billing_interval", "renewal_date"], names: { name: "Name", cost_cents: `Cost (${CURRENCY})`, billing: "Paid every", billing_interval: "How many", renewal_date: "Next payment" } },
};
const LISTS = { clients: "clients", members: "members", packages: "packages" } as const;
const box = "w-full rounded-lg border border-input bg-popover px-3 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25", two = (n: number) => String(n).padStart(2, "0");
const today = () => { const d = new Date(); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };

/** Asks for the details first and creates the record only when you press the button. */
export function NewDialog({ entity, defaults = {}, title, open, onOpenChange, goto }: { entity: EntityKey; defaults?: Record<string, unknown>; title?: string; open: boolean; onOpenChange: (open: boolean) => void; goto?: string }) {
  if (entity === "meetings") return <ScheduleDialog defaults={defaults} open={open} onOpenChange={onOpenChange} goto={goto} />;
  return <RecordDialog {...{ entity, defaults, title, open, onOpenChange, goto }} />;
}
function RecordDialog({ entity, defaults = {}, title, open, onOpenChange, goto }: Parameters<typeof NewDialog>[0]) {
  const form = FORMS[entity]!, { data, error } = useOptions(open);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onInteractOutside={(e) => e.preventDefault()} className="max-h-[90vh] overflow-y-auto sm:max-w-[560px]">
        <DialogHeader><DialogTitle>{title ?? form.title}</DialogTitle><DialogDescription className={form.text ? undefined : "sr-only"}>{form.text ?? "Fill in the details."}</DialogDescription></DialogHeader>
        {error ? <p role="alert" className="text-bad">This didn&apos;t load. Close it and try again.</p> : !data ? <p role="status" className="py-6 text-muted-foreground">Loading.</p> : <Body entity={entity} form={form} o={data} defaults={defaults} goto={goto} close={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function Body({ entity, form, o, defaults, goto, close }: { entity: EntityKey; form: Form; o: Options; defaults: Record<string, unknown>; goto?: string; close: () => void }) {
  const e = get(entity), fields = form.fields.map((k) => e.fields.find((f) => f.key === k)!), router = useRouter(), { href } = useOpen(), { pending, run } = useAction();
  const [v, set] = useState<Record<string, unknown>>(() => ({ ...form.start, ...(form.start?.spent_on ? { spent_on: today() } : {}), ...defaults }));
  const send = () => {
    const row = { ...v };
    if (typeof row.starts_at === "string" && row.starts_at) row.starts_at = new Date(row.starts_at).toISOString();
    for (const f of fields) if (f.type === "number" && f.required && row[f.key] == null) row[f.key] = "0";
    run(() => createRecord(entity, row), { then: (id) => {
      close();
      if (!id) return;
      if (form.then === "page") return router.push(`${e.path === "/pipeline" ? "/clients" : e.path}/${id}`);
      const to = goto ? `${goto}?open=${id}` : href(id);
      if (form.then === "panel") router.push(to, { scroll: false });
      else toast.success(`${e.one[0].toUpperCase()}${e.one.slice(1)} added`, { action: { label: "Open", onClick: () => router.push(to, { scroll: false }) } });
    } });
  };
  const control = (f: Field) => {
    const id = `n-${f.key}`, value = String(v[f.key] ?? ""), on = (x: unknown) => set({ ...v, [f.key]: x }), need = f.required && f.type !== "number";
    if (f.type === "multiselect") { const l = (v[f.key] as string[]) ?? []; return <div role="group" aria-labelledby={`${id}-l`} className="flex flex-wrap gap-1.5">{f.options!.map((x) => <button key={x} type="button" aria-pressed={l.includes(x)} onClick={() => on(l.includes(x) ? l.filter((y) => y !== x) : [...l, x])} className={cn("rounded-lg border px-3 py-1.5 text-[13px] text-muted-foreground hover:text-foreground", l.includes(x) && "border-brand bg-brand-soft text-brand")}>{x}</button>)}</div>; }
    if (f.type === "relation" || f.type === "select" || f.type === "status") {
      const l = f.type === "relation" ? o[LISTS[f.relation as keyof typeof LISTS]].map((x) => [x.id, x.name]) : (form.options?.[f.key] ?? f.options!).map((x) => [x, plain(x)]);
      return <select id={id} value={value} required={need} onChange={(x) => on(x.target.value)} className={cn(box, "h-9")}>{!(f.required && value) && <option value="">{f.relation === "clients" ? "No client" : f.relation === "members" ? "Nobody yet" : "Not set"}</option>}{l.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>;
    }
    if (f.type === "longtext") return <textarea id={id} value={value} rows={3} onChange={(x) => on(x.target.value)} className={cn(box, "py-2")} />;
    return <Input id={id} className="h-9" value={value} required={need} autoFocus={f === fields[0]} onChange={(x) => on(x.target.value)} placeholder={f.type === "money" ? "0.00" : f.type === "number" ? "0" : undefined}
      type={f.type === "date" ? "date" : f.type === "datetime" ? "datetime-local" : f.type === "email" ? "email" : f.type === "number" ? "number" : "text"} min={f.type === "number" ? f.min ?? 0 : undefined} inputMode={f.type === "money" ? "decimal" : undefined} />;
  };
  return (
    <form onSubmit={(x) => { x.preventDefault(); send(); }} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">{fields.map((f, i) => <div key={f.key} className={cn("min-w-0 space-y-1.5", (i === 0 && f.type === "text" || f.type === "longtext" || f.type === "multiselect" || f.key === "url") && "sm:col-span-2")}><Label id={`n-${f.key}-l`} htmlFor={`n-${f.key}`}>{form.names?.[f.key] ?? f.label}</Label>{control(f)}{form.hints?.[f.key] && <p className="text-xs text-faint">{form.hints[f.key]}</p>}</div>)}</div>
      <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={close}>Cancel</Button><Button disabled={pending}>{pending ? "Adding" : "Add"}</Button></div>
    </form>
  );
}

/** `bare` is only a plus sign, for the top of a board column. */
export function NewButton({ entity, defaults, label = "New", variant = "default", goto, size = "default", bare }: { goto?: string; entity: EntityKey; defaults?: Record<string, unknown>; label?: string; variant?: "default" | "ghost" | "outline" | "soft"; size?: "sm" | "default"; bare?: boolean }) {
  const [open, setOpen] = useState(false), show = () => setOpen(true);
  return <>{bare ? <button type="button" onClick={show} aria-label={label} title={label} className="grid size-6 place-items-center rounded-md text-faint outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"><Plus className="size-4" /></button> : <Button size={size} variant={variant} onClick={show}>{variant === "default" && <Plus className="size-3.5" />}{label}</Button>}
    <NewDialog entity={entity} defaults={defaults} title={label === "New" || bare ? undefined : label} open={open} onOpenChange={setOpen} goto={goto} /></>;
}

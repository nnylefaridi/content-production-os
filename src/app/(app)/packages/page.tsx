import { Package } from "lucide-react";
import Link from "next/link";
import { NewButton } from "@/components/app/new-record";
import { Avatar, Blank, Fact, Facts } from "@/components/app/kit";
import { PageShell } from "@/components/app/page";
import { RecordPanel } from "@/components/app/panel";
import { Button } from "@/components/ui/button";
import { list, record, type Search } from "@/lib/data";
import { plainMoney } from "@/lib/format";
import { requireMember } from "@/lib/session";
import { cn } from "@/lib/utils";

export const metadata = { title: "Packages" };
export default async function Packages({ searchParams }: { searchParams: Search }) {
  const m = await requireMember(), { open } = await searchParams;
  const [rows, clients, row] = await Promise.all([list("packages", (q) => q.order("monthly_retainer_cents")), list("clients", (q) => q.in("stage", ["Contract Signed", "Invoice Sent", "Paid - Onboarding", "Closed - Active Client"]).order("name"), "id,name,color,package_id"), record("packages", open)]);
  return (
    <PageShell fill icon={Package} title="Packages" sub="Pick one on a lead, and the contract, invoice and post limits fill themselves in" actions={m.isAdmin ? <NewButton entity="packages" label="New package" /> : null}>
      {!rows.length && <Blank icon={Package} title="No packages yet" action={m.isAdmin && <NewButton entity="packages" label="Create your first package" />}>A package is what you sell: a price, and how many posts they get.</Blank>}
      <div className={cn("grid sm:grid-cols-2 lg:grid-cols-3", rows.length > 0 && rows.length <= 3 && "lg:h-full")}>{rows.map((p) => { const used = clients.filter((c) => c.package_id === p.id); return <section key={p.id} className="border-r border-b px-5 py-6 sm:px-7 lg:last:border-r-0 lg:nth-[3n]:border-r-0">
        <h2 className="text-[15px] leading-[22px] font-semibold">{String(p.name)}</h2><p className="mt-1 flex items-baseline gap-2"><span className="text-[22px] leading-7 font-semibold tracking-[-0.02em] tabular-nums">{plainMoney(p.monthly_retainer_cents as number)}</span><span className="text-[13px] text-faint">a month</span></p>{p.description ? <p className="mt-2 text-[13px] leading-[18px] text-muted-foreground">{String(p.description)}</p> : null}
        <div className="mt-4 mb-5"><Facts><Fact label="Posts">{`${p.posts_per_month} a month`}</Fact><Fact label="Platforms">{String(p.platforms_count)}</Fact><Fact label="Revisions">{`${p.max_revisions} per post`}</Fact>
          <Fact label="Payment">{(p.upfront_percent as number) < 100 && p.remainder_day ? `${p.upfront_percent}% up front, rest on day ${p.remainder_day}` : "100% up front"}</Fact>
          <Fact label="Used by"><span className="flex flex-wrap gap-1">{used.length ? used.map((c) => <Link key={c.id} href={`/clients/${c.id}`} title={String(c.name)} aria-label={String(c.name)}><Avatar name={String(c.name)} color={c.color as number} size={20} /></Link>) : <span className="text-faint">Nobody yet</span>}</span></Fact></Facts></div>
        {m.isAdmin && <Button variant="outline" asChild><Link href={`/packages?open=${p.id}`} scroll={false}>Edit package</Link></Button>}</section>; })}</div>
      {row && <RecordPanel entity="packages" row={row} lookups={{}} canDelete={m.isAdmin} />}
    </PageShell>
  );
}

-- Package payment structure: percent due up front, and the day of the billing month for the rest.
alter table public.packages
  add column upfront_percent int not null default 100 check (upfront_percent between 1 and 100),
  add column remainder_day int check (remainder_day is null or remainder_day between 1 and 28);

alter table public.packages
  add constraint packages_split_needs_day check (upfront_percent = 100 or remainder_day is not null);

-- Existing invoices stay as they are. New split invoices record which part of which billing month they are.
alter table public.invoices drop constraint if exists invoices_kind_check;
alter table public.invoices add constraint invoices_kind_check check (kind in ('first', 'recurring', 'manual', 'installment'));
alter table public.invoices
  add column installment smallint check (installment is null or installment in (1, 2)),
  add column period_on date;

-- one_first_invoice still allows only one kind=first row per contract (the deposit).
-- This stops the scheduler from issuing the same installment twice after a restart.
create unique index one_installment on public.invoices (contract_id, period_on, installment)
  where installment is not null and contract_id is not null;

-- Live packages named Premium use a 50/50 split, remainder on day 15. Every other package stays 100% up front.
update public.packages
set upfront_percent = 50, remainder_day = 15
where name = 'Premium (Most popular)' or name ilike 'Premium%';

-- Replies to outgoing mail can go to a real inbox, even when the From address is send-only.
alter table public.agencies add column reply_to text;
grant select (reply_to) on public.agencies to authenticated;

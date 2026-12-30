-- Deleting a meeting must still tell the worker which Cal.com booking to cancel.
-- The row is gone by the time the worker runs, so the booking id is copied into the event.
-- client_id is left empty when the client (or the whole agency) is being removed in the same statement,
-- so this insert cannot block that delete.

create or replace function emit_meeting_deleted() returns trigger
language plpgsql security definer set search_path = '' as $$
declare cid uuid := old.client_id;
begin
  if not exists (select 1 from public.agencies where id = old.agency_id) then return old; end if;
  if cid is not null and not exists (select 1 from public.clients where id = cid) then cid := null; end if;
  insert into public.events (agency_id, client_id, entity_id, type, payload)
  values (old.agency_id, cid, old.id, 'meeting.deleted',
    jsonb_strip_nulls(jsonb_build_object('status', old.status, 'record', to_jsonb(old))));
  return old;
end $$;

create trigger emit_deleted after delete on meetings for each row execute function emit_meeting_deleted();

revoke execute on function emit_meeting_deleted() from public, anon, authenticated;

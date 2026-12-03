-- Reopen resolved support tickets when their requester replies.
-- Validate the ticket segment of private support attachment object paths.
create or replace function private.fkt_support_reopen_resolved_ticket()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.fkt_support_tickets as ticket
  set status = 'open'
  where ticket.id = new.ticket_id
    and ticket.created_by = new.author_id
    and ticket.status = 'resolved';

  return new;
end;
$$;

revoke all on function private.fkt_support_reopen_resolved_ticket() from public, anon, authenticated;

drop trigger if exists fkt_support_reopen_on_requester_reply on public.fkt_support_messages;
create trigger fkt_support_reopen_on_requester_reply
after insert on public.fkt_support_messages
for each row
execute function private.fkt_support_reopen_resolved_ticket();

drop policy if exists fkt_support_files_insert on storage.objects;
create policy fkt_support_files_insert
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'fkt-support-attachments'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.fkt_support_tickets as ticket
    where ticket.id::text = (storage.foldername(name))[2]
      and ticket.created_by = (select auth.uid())
  )
);

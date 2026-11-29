-- Complete the Works onboarding when the workspace records its first obra.
create or replace function private.complete_works_onboarding_after_first_obra()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
begin
  update public.workspace_module_onboarding
  set status = 'completed',
      current_step = null,
      started_at = coalesce(started_at, now()),
      completed_at = coalesce(completed_at, now()),
      updated_at = now()
  where workspace_id = new.workspace_id
    and module_slug = 'obras'
    and status <> 'completed';

  return new;
end;
$$;

revoke all on function private.complete_works_onboarding_after_first_obra() from public;
revoke all on function private.complete_works_onboarding_after_first_obra() from anon;
revoke all on function private.complete_works_onboarding_after_first_obra() from authenticated;

drop trigger if exists complete_works_onboarding_after_first_obra on public.obras;
create trigger complete_works_onboarding_after_first_obra
after insert on public.obras
for each row
execute function private.complete_works_onboarding_after_first_obra();

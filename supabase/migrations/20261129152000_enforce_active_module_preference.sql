-- Enforce that a user's selected module is active in the workspace.
create or replace function private.assert_active_workspace_module_preference()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
begin
  if new.active_module_slug is not null and not exists (
    select 1
    from public.workspace_modules wm
    where wm.workspace_id = new.workspace_id
      and wm.module_slug = new.active_module_slug
      and wm.is_active = true
  ) then
    raise exception 'The selected module is not active in this workspace'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function private.assert_active_workspace_module_preference() from public;
revoke all on function private.assert_active_workspace_module_preference() from anon;
revoke all on function private.assert_active_workspace_module_preference() from authenticated;

drop trigger if exists user_workspace_preferences_require_active_module
  on public.user_workspace_preferences;

create trigger user_workspace_preferences_require_active_module
before insert or update of workspace_id, active_module_slug
on public.user_workspace_preferences
for each row
execute function private.assert_active_workspace_module_preference();

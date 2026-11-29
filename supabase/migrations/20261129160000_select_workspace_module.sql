-- Activate a workspace module and select it for the current member atomically.
-- Works is the only module currently available for new activation.
create or replace function public.select_workspace_module(
  _workspace_id uuid,
  _module_slug text
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth, private
as $$
declare
  _user_id uuid := auth.uid();
  _is_active boolean := false;
begin
  if _user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if not private.workspace_can_read(_workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;

  select wm.is_active
    into _is_active
  from public.workspace_modules wm
  where wm.workspace_id = _workspace_id
    and wm.module_slug = _module_slug;

  if not coalesce(_is_active, false) then
    if not private.workspace_can_write(_workspace_id) then
      raise exception 'Only workspace owners, admins or editors can activate modules'
        using errcode = '42501';
    end if;

    if _module_slug is distinct from 'obras' then
      raise exception 'This module is not currently available for activation'
        using errcode = '22023';
    end if;

    insert into public.workspace_modules (
      workspace_id, module_slug, is_active, activated_by
    ) values (_workspace_id, _module_slug, true, _user_id)
    on conflict (workspace_id, module_slug)
    do update set is_active = true, updated_at = now();

    insert into public.workspace_module_onboarding (
      workspace_id, module_slug, status, current_step, started_at
    ) values (
      _workspace_id, _module_slug, 'in_progress', 'first_record', now()
    )
    on conflict (workspace_id, module_slug) do nothing;
  end if;

  insert into public.user_workspace_preferences (
    workspace_id, user_id, active_module_slug
  ) values (_workspace_id, _user_id, _module_slug)
  on conflict (workspace_id, user_id)
  do update set active_module_slug = excluded.active_module_slug,
                updated_at = now();
end;
$$;

revoke all on function public.select_workspace_module(uuid, text) from public;
revoke all on function public.select_workspace_module(uuid, text) from anon;
grant execute on function public.select_workspace_module(uuid, text) to authenticated;

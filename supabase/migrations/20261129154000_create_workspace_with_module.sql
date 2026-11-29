-- Create a primary workspace and its first module atomically.
-- At present, Works is the only module exposed for activation in the UI.
create or replace function public.create_workspace_with_module(
  _name text,
  _module_slug text
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  _user_id uuid := auth.uid();
  _workspace_id uuid;
  _workspace_name text := nullif(btrim(_name), '');
begin
  if _user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if _module_slug is distinct from 'obras' then
    raise exception 'This module is not currently available for activation'
      using errcode = '22023';
  end if;

  if _workspace_name is null or char_length(_workspace_name) > 100 then
    raise exception 'Workspace name must contain between 1 and 100 characters'
      using errcode = '22023';
  end if;

  if exists (
    select 1 from public.workspaces w where w.user_id = _user_id
  ) or exists (
    select 1 from public.workspace_members wm where wm.user_id = _user_id
  ) then
    raise exception 'This account is already associated with a workspace'
      using errcode = '23505';
  end if;

  insert into public.workspaces (user_id, modulo, name)
  values (_user_id, _module_slug, _workspace_name)
  returning id into _workspace_id;

  insert into public.workspace_modules (
    workspace_id, module_slug, is_active, activated_by
  ) values (_workspace_id, _module_slug, true, _user_id);

  insert into public.user_workspace_preferences (
    workspace_id, user_id, active_module_slug
  ) values (_workspace_id, _user_id, _module_slug);

  insert into public.workspace_module_onboarding (
    workspace_id, module_slug, status, current_step, started_at
  ) values (
    _workspace_id, _module_slug, 'in_progress', 'first_record', now()
  );

  return _workspace_id;
end;
$$;

revoke all on function public.create_workspace_with_module(text, text) from public;
revoke all on function public.create_workspace_with_module(text, text) from anon;
grant execute on function public.create_workspace_with_module(text, text) to authenticated;

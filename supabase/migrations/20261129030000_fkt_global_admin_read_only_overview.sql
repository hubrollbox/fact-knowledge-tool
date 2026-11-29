-- Read-only global overview: user and workspace metadata only.
-- Operational records remain protected by each module's own authorization rules.

create or replace function private.fkt_global_admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  if auth.uid() is null or not private.is_fkt_global_admin() then
    raise exception 'Acesso reservado ao Administrador Global' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'users', coalesce((
      select jsonb_agg(jsonb_build_object(
        'user_id', u.id,
        'email', u.email,
        'created_at', u.created_at,
        'last_sign_in_at', u.last_sign_in_at,
        'is_global_admin', exists (
          select 1 from public.fkt_global_admins ga where ga.user_id = u.id
        ),
        'workspace_count', (
          select count(distinct memberships.workspace_id)
          from (
            select wm.workspace_id
            from public.workspace_members wm
            where wm.user_id = u.id
            union
            select w.id as workspace_id
            from public.workspaces w
            where w.user_id = u.id
          ) memberships
        )
      ) order by u.created_at desc)
      from auth.users u
    ), '[]'::jsonb),
    'workspaces', coalesce((
      select jsonb_agg(jsonb_build_object(
        'workspace_id', w.id,
        'name', w.name,
        'module', w.modulo,
        'owner_user_id', w.user_id,
        'owner_email', owner.email,
        'created_at', w.created_at,
        'member_count', (
          select count(distinct members.user_id)
          from (
            select wm.user_id
            from public.workspace_members wm
            where wm.workspace_id = w.id
            union
            select w.user_id
          ) members
        )
      ) order by w.created_at desc)
      from public.workspaces w
      left join auth.users owner on owner.id = w.user_id
    ), '[]'::jsonb)
  ) into result;

  return result;
end;
$$;

revoke all on function private.fkt_global_admin_overview() from public, anon;
grant execute on function private.fkt_global_admin_overview() to authenticated;

create or replace function public.fkt_global_admin_overview()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select private.fkt_global_admin_overview();
$$;

revoke all on function public.fkt_global_admin_overview() from public, anon;
grant execute on function public.fkt_global_admin_overview() to authenticated;

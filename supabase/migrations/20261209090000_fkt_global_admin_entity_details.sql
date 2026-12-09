-- Read-only operational details for the single Global Admin.
-- Never return auth metadata, credentials, or OAuth secrets.
create or replace function private.fkt_global_admin_entity_detail(
  _user_id uuid default null,
  _workspace_id uuid default null
)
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

  if (_user_id is null) = (_workspace_id is null) then
    raise exception 'Indique exactamente um utilizador ou workspace' using errcode = '22023';
  end if;

  if _user_id is not null then
    select jsonb_build_object(
      'type', 'user',
      'user', jsonb_build_object(
        'user_id', u.id,
        'email', u.email,
        'created_at', u.created_at,
        'last_sign_in_at', u.last_sign_in_at,
        'is_global_admin', exists (
          select 1 from public.fkt_global_admins ga where ga.user_id = u.id
        )
      ),
      'workspaces', coalesce((
        select jsonb_agg(
          jsonb_build_object(
            'workspace_id', membership.workspace_id,
            'name', membership.name,
            'module', membership.modulo,
            'role', membership.role,
            'created_at', membership.created_at
          ) order by membership.created_at desc, membership.workspace_id
        )
        from (
          select w.id as workspace_id, w.name, w.modulo, 'Owner'::text as role, w.created_at
          from public.workspaces w
          where w.user_id = u.id
          union
          select w.id, w.name, w.modulo, wm.role, w.created_at
          from public.workspace_members wm
          join public.workspaces w on w.id = wm.workspace_id
          where wm.user_id = u.id and w.user_id <> u.id
        ) membership
      ), '[]'::jsonb)
    ) into result
    from auth.users u
    where u.id = _user_id;

    if result is null then
      raise exception 'Utilizador não encontrado' using errcode = 'P0002';
    end if;
    return result;
  end if;

  select jsonb_build_object(
    'type', 'workspace',
    'workspace', jsonb_build_object(
      'workspace_id', w.id,
      'name', w.name,
      'module', w.modulo,
      'owner_user_id', w.user_id,
      'owner_email', owner.email,
      'created_at', w.created_at,
      'updated_at', w.updated_at
    ),
    'members', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'user_id', member.user_id,
          'email', member.email,
          'role', member.role,
          'created_at', member.created_at
        ) order by member.created_at, member.user_id
      )
      from (
        select w.user_id, owner.email, 'Owner'::text as role, w.created_at
        union
        select wm.user_id, u.email, wm.role, wm.created_at
        from public.workspace_members wm
        left join auth.users u on u.id = wm.user_id
        where wm.workspace_id = w.id and wm.user_id <> w.user_id
      ) member
    ), '[]'::jsonb),
    'member_count', (
      select count(distinct member_ids.user_id)
      from (
        select w.user_id as user_id
        union
        select wm.user_id from public.workspace_members wm
        where wm.workspace_id = w.id
      ) member_ids
    )
  ) into result
  from public.workspaces w
  left join auth.users owner on owner.id = w.user_id
  where w.id = _workspace_id;

  if result is null then
    raise exception 'Workspace não encontrado' using errcode = 'P0002';
  end if;
  return result;
end;
$$;

revoke all on function private.fkt_global_admin_entity_detail(uuid, uuid) from public, anon;
grant execute on function private.fkt_global_admin_entity_detail(uuid, uuid) to authenticated;

create or replace function public.fkt_global_admin_entity_detail(
  _user_id uuid default null,
  _workspace_id uuid default null
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select private.fkt_global_admin_entity_detail(_user_id, _workspace_id);
$$;

revoke all on function public.fkt_global_admin_entity_detail(uuid, uuid) from public, anon;
grant execute on function public.fkt_global_admin_entity_detail(uuid, uuid) to authenticated;

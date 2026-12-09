-- Paginated, searchable directory for the Global Admin console.
-- Keeps auth.users and workspace metadata behind the existing single-admin gate.

create or replace function private.fkt_global_admin_directory(
  _users_limit integer default 25,
  _users_offset integer default 0,
  _users_search text default null,
  _workspaces_limit integer default 25,
  _workspaces_offset integer default 0,
  _workspaces_search text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
  users_limit integer := coalesce(_users_limit, 25);
  users_offset integer := coalesce(_users_offset, 0);
  workspaces_limit integer := coalesce(_workspaces_limit, 25);
  workspaces_offset integer := coalesce(_workspaces_offset, 0);
  users_search text := nullif(btrim(_users_search), '');
  workspaces_search text := nullif(btrim(_workspaces_search), '');
begin
  if auth.uid() is null or not private.is_fkt_global_admin() then
    raise exception 'Acesso reservado ao Administrador Global' using errcode = '42501';
  end if;

  if users_limit < 1 or users_limit > 100
    or workspaces_limit < 1 or workspaces_limit > 100
    or users_offset < 0 or workspaces_offset < 0 then
    raise exception 'Parâmetros de paginação inválidos' using errcode = '22023';
  end if;

  select jsonb_build_object(
    'users', coalesce((
      select jsonb_agg(page.row_data order by page.created_at desc, page.user_id)
      from (
        select
          u.created_at,
          u.id as user_id,
          jsonb_build_object(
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
                select w.id
                from public.workspaces w
                where w.user_id = u.id
              ) memberships
            )
          ) as row_data
        from auth.users u
        where users_search is null
          or coalesce(u.email, '') ilike '%' || users_search || '%'
          or u.id::text ilike '%' || users_search || '%'
        order by u.created_at desc, u.id
        limit users_limit offset users_offset
      ) page
    ), '[]'::jsonb),
    'users_total', (
      select count(*) from auth.users u
      where users_search is null
        or coalesce(u.email, '') ilike '%' || users_search || '%'
        or u.id::text ilike '%' || users_search || '%'
    ),
    'users_limit', users_limit,
    'users_offset', users_offset,
    'workspaces', coalesce((
      select jsonb_agg(page.row_data order by page.created_at desc, page.workspace_id)
      from (
        select
          w.created_at,
          w.id as workspace_id,
          jsonb_build_object(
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
          ) as row_data
        from public.workspaces w
        left join auth.users owner on owner.id = w.user_id
        where workspaces_search is null
          or coalesce(w.name, '') ilike '%' || workspaces_search || '%'
          or coalesce(owner.email, '') ilike '%' || workspaces_search || '%'
          or w.id::text ilike '%' || workspaces_search || '%'
        order by w.created_at desc, w.id
        limit workspaces_limit offset workspaces_offset
      ) page
    ), '[]'::jsonb),
    'workspaces_total', (
      select count(*)
      from public.workspaces w
      left join auth.users owner on owner.id = w.user_id
      where workspaces_search is null
        or coalesce(w.name, '') ilike '%' || workspaces_search || '%'
        or coalesce(owner.email, '') ilike '%' || workspaces_search || '%'
        or w.id::text ilike '%' || workspaces_search || '%'
    ),
    'workspaces_limit', workspaces_limit,
    'workspaces_offset', workspaces_offset
  ) into result;

  return result;
end;
$$;

revoke all on function private.fkt_global_admin_directory(integer, integer, text, integer, integer, text) from public, anon;
grant execute on function private.fkt_global_admin_directory(integer, integer, text, integer, integer, text) to authenticated;

create or replace function public.fkt_global_admin_directory(
  _users_limit integer default 25,
  _users_offset integer default 0,
  _users_search text default null,
  _workspaces_limit integer default 25,
  _workspaces_offset integer default 0,
  _workspaces_search text default null
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select private.fkt_global_admin_directory(
    _users_limit, _users_offset, _users_search,
    _workspaces_limit, _workspaces_offset, _workspaces_search
  );
$$;

revoke all on function public.fkt_global_admin_directory(integer, integer, text, integer, integer, text) from public, anon;
grant execute on function public.fkt_global_admin_directory(integer, integer, text, integer, integer, text) to authenticated;

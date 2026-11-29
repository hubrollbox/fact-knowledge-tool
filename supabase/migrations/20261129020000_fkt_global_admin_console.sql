-- FKT Global Admin Console foundation
-- Adds controlled administrator management and append-only administrative audit.

create table if not exists public.fkt_global_admin_audit (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid not null references auth.users(id) on delete restrict,
  action text not null check (action in ('admin_added', 'admin_removed')),
  target_user_id uuid not null,
  target_email text not null,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists fkt_global_admin_audit_created_at_idx
  on public.fkt_global_admin_audit (created_at desc);

alter table public.fkt_global_admin_audit enable row level security;
revoke all on table public.fkt_global_admin_audit from public, anon, authenticated;
grant select on table public.fkt_global_admin_audit to authenticated;

drop policy if exists fkt_global_admin_audit_read on public.fkt_global_admin_audit;
create policy fkt_global_admin_audit_read
  on public.fkt_global_admin_audit
  for select to authenticated
  using (private.is_fkt_global_admin());

create or replace function private.fkt_global_admin_list()
returns table (
  user_id uuid,
  email text,
  created_at timestamptz,
  created_by uuid,
  note text
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.user_id, u.email::text, a.created_at, a.created_by, a.note
  from public.fkt_global_admins a
  join auth.users u on u.id = a.user_id
  where private.is_fkt_global_admin()
  order by a.created_at asc;
$$;

create or replace function private.fkt_global_admin_audit_list()
returns table (
  id uuid,
  actor_email text,
  action text,
  target_email text,
  note text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select l.id, actor.email::text, l.action, l.target_email, l.note, l.created_at
  from public.fkt_global_admin_audit l
  join auth.users actor on actor.id = l.actor_user_id
  where private.is_fkt_global_admin()
  order by l.created_at desc
  limit 100;
$$;

create or replace function private.fkt_global_admin_add(_email text, _note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_id uuid;
  target_email text;
begin
  if auth.uid() is null or not private.is_fkt_global_admin() then
    raise exception 'Acesso reservado ao Administrador Global' using errcode = '42501';
  end if;

  if _email is null or length(btrim(_email)) > 254
     or position('@' in btrim(_email)) < 2 or position(' ' in btrim(_email)) > 0 then
    raise exception 'Endereço de email inválido' using errcode = '22023';
  end if;

  select u.id, lower(u.email)::text
    into target_id, target_email
  from auth.users u
  where lower(u.email) = lower(btrim(_email));

  if target_id is null then
    raise exception 'Não existe uma conta com esse email' using errcode = 'P0002';
  end if;

  insert into public.fkt_global_admins (user_id, created_by, note)
  values (target_id, auth.uid(), nullif(btrim(_note), ''))
  on conflict (user_id) do nothing;

  if not found then
    raise exception 'A conta já é Administrador Global' using errcode = '23505';
  end if;

  insert into public.fkt_global_admin_audit
    (actor_user_id, action, target_user_id, target_email, note)
  values
    (auth.uid(), 'admin_added', target_id, target_email, nullif(btrim(_note), ''));

  return target_id;
end;
$$;

create or replace function private.fkt_global_admin_remove(_email text, _note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_id uuid;
  target_email text;
  admin_count integer;
begin
  if auth.uid() is null or not private.is_fkt_global_admin() then
    raise exception 'Acesso reservado ao Administrador Global' using errcode = '42501';
  end if;

  select u.id, lower(u.email)::text
    into target_id, target_email
  from auth.users u
  where lower(u.email) = lower(btrim(_email));

  if target_id is null then
    raise exception 'Não existe uma conta com esse email' using errcode = 'P0002';
  end if;

  perform pg_advisory_xact_lock(hashtext('fkt_global_admins'));
  select count(*) into admin_count from public.fkt_global_admins;
  if admin_count <= 1 then
    raise exception 'Não é possível remover o último Administrador Global' using errcode = '23514';
  end if;

  delete from public.fkt_global_admins where user_id = target_id;
  if not found then
    raise exception 'A conta não é Administrador Global' using errcode = 'P0002';
  end if;

  insert into public.fkt_global_admin_audit
    (actor_user_id, action, target_user_id, target_email, note)
  values
    (auth.uid(), 'admin_removed', target_id, target_email, nullif(btrim(_note), ''));

  return target_id;
end;
$$;

revoke all on function private.fkt_global_admin_list() from public, anon;
revoke all on function private.fkt_global_admin_audit_list() from public, anon;
revoke all on function private.fkt_global_admin_add(text, text) from public, anon;
revoke all on function private.fkt_global_admin_remove(text, text) from public, anon;
grant execute on function private.fkt_global_admin_list() to authenticated;
grant execute on function private.fkt_global_admin_audit_list() to authenticated;
grant execute on function private.fkt_global_admin_add(text, text) to authenticated;
grant execute on function private.fkt_global_admin_remove(text, text) to authenticated;

create or replace function public.fkt_global_admin_list()
returns table (user_id uuid, email text, created_at timestamptz, created_by uuid, note text)
language sql
stable
security invoker
set search_path = ''
as $$ select * from private.fkt_global_admin_list(); $$;

create or replace function public.fkt_global_admin_audit_list()
returns table (id uuid, actor_email text, action text, target_email text, note text, created_at timestamptz)
language sql
stable
security invoker
set search_path = ''
as $$ select * from private.fkt_global_admin_audit_list(); $$;

create or replace function public.fkt_global_admin_add(_email text, _note text default null)
returns uuid
language sql
security invoker
set search_path = ''
as $$ select private.fkt_global_admin_add(_email, _note); $$;

create or replace function public.fkt_global_admin_remove(_email text, _note text default null)
returns uuid
language sql
security invoker
set search_path = ''
as $$ select private.fkt_global_admin_remove(_email, _note); $$;

revoke all on function public.fkt_global_admin_list() from public, anon;
revoke all on function public.fkt_global_admin_audit_list() from public, anon;
revoke all on function public.fkt_global_admin_add(text, text) from public, anon;
revoke all on function public.fkt_global_admin_remove(text, text) from public, anon;
grant execute on function public.fkt_global_admin_list() to authenticated;
grant execute on function public.fkt_global_admin_audit_list() to authenticated;
grant execute on function public.fkt_global_admin_add(text, text) to authenticated;
grant execute on function public.fkt_global_admin_remove(text, text) to authenticated;
 then
    raise exception 'Endereço de email inválido' using errcode = '22023';
  end if;

  select u.id, lower(u.email)::text
    into target_id, target_email
  from auth.users u
  where lower(u.email) = lower(btrim(_email));

  if target_id is null then
    raise exception 'Não existe uma conta com esse email' using errcode = 'P0002';
  end if;

  insert into public.fkt_global_admins (user_id, created_by, note)
  values (target_id, auth.uid(), nullif(btrim(_note), ''))
  on conflict (user_id) do nothing;

  if not found then
    raise exception 'A conta já é Administrador Global' using errcode = '23505';
  end if;

  insert into public.fkt_global_admin_audit
    (actor_user_id, action, target_user_id, target_email, note)
  values
    (auth.uid(), 'admin_added', target_id, target_email, nullif(btrim(_note), ''));

  return target_id;
end;
$$;

create or replace function private.fkt_global_admin_remove(_email text, _note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_id uuid;
  target_email text;
  admin_count integer;
begin
  if auth.uid() is null or not private.is_fkt_global_admin() then
    raise exception 'Acesso reservado ao Administrador Global' using errcode = '42501';
  end if;

  select u.id, lower(u.email)::text
    into target_id, target_email
  from auth.users u
  where lower(u.email) = lower(btrim(_email));

  if target_id is null then
    raise exception 'Não existe uma conta com esse email' using errcode = 'P0002';
  end if;

  perform pg_advisory_xact_lock(hashtext('fkt_global_admins'));
  select count(*) into admin_count from public.fkt_global_admins;
  if admin_count <= 1 then
    raise exception 'Não é possível remover o último Administrador Global' using errcode = '23514';
  end if;

  delete from public.fkt_global_admins where user_id = target_id;
  if not found then
    raise exception 'A conta não é Administrador Global' using errcode = 'P0002';
  end if;

  insert into public.fkt_global_admin_audit
    (actor_user_id, action, target_user_id, target_email, note)
  values
    (auth.uid(), 'admin_removed', target_id, target_email, nullif(btrim(_note), ''));

  return target_id;
end;
$$;

revoke all on function private.fkt_global_admin_list() from public, anon;
revoke all on function private.fkt_global_admin_audit_list() from public, anon;
revoke all on function private.fkt_global_admin_add(text, text) from public, anon;
revoke all on function private.fkt_global_admin_remove(text, text) from public, anon;
grant execute on function private.fkt_global_admin_list() to authenticated;
grant execute on function private.fkt_global_admin_audit_list() to authenticated;
grant execute on function private.fkt_global_admin_add(text, text) to authenticated;
grant execute on function private.fkt_global_admin_remove(text, text) to authenticated;

create or replace function public.fkt_global_admin_list()
returns table (user_id uuid, email text, created_at timestamptz, created_by uuid, note text)
language sql
stable
security invoker
set search_path = ''
as $$ select * from private.fkt_global_admin_list(); $$;

create or replace function public.fkt_global_admin_audit_list()
returns table (id uuid, actor_email text, action text, target_email text, note text, created_at timestamptz)
language sql
stable
security invoker
set search_path = ''
as $$ select * from private.fkt_global_admin_audit_list(); $$;

create or replace function public.fkt_global_admin_add(_email text, _note text default null)
returns uuid
language sql
security invoker
set search_path = ''
as $$ select private.fkt_global_admin_add(_email, _note); $$;

create or replace function public.fkt_global_admin_remove(_email text, _note text default null)
returns uuid
language sql
security invoker
set search_path = ''
as $$ select private.fkt_global_admin_remove(_email, _note); $$;

revoke all on function public.fkt_global_admin_list() from public, anon;
revoke all on function public.fkt_global_admin_audit_list() from public, anon;
revoke all on function public.fkt_global_admin_add(text, text) from public, anon;
revoke all on function public.fkt_global_admin_remove(text, text) from public, anon;
grant execute on function public.fkt_global_admin_list() to authenticated;
grant execute on function public.fkt_global_admin_audit_list() to authenticated;
grant execute on function public.fkt_global_admin_add(text, text) to authenticated;
grant execute on function public.fkt_global_admin_remove(text, text) to authenticated;

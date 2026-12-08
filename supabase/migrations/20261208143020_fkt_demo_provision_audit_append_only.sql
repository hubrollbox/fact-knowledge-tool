create table public.fkt_demo_provision_audit (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null check (action = 'prepare'),
  status text not null check (status in ('succeeded', 'failed')),
  target_emails text[] not null default '{}',
  created_accounts text[] not null default '{}',
  workspace_id uuid references public.workspaces(id) on delete set null,
  created_at timestamptz not null default now()
);

create index fkt_demo_provision_audit_created_at_idx
  on public.fkt_demo_provision_audit (created_at desc);

create index fkt_demo_provision_audit_actor_idx
  on public.fkt_demo_provision_audit (actor_user_id, created_at desc);

alter table public.fkt_demo_provision_audit enable row level security;

revoke all on public.fkt_demo_provision_audit
  from public, anon, authenticated, service_role;

grant select on public.fkt_demo_provision_audit to authenticated;
grant insert on public.fkt_demo_provision_audit to service_role;

create policy fkt_demo_provision_audit_read
  on public.fkt_demo_provision_audit
  for select to authenticated
  using (private.is_fkt_global_admin());

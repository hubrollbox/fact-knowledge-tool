-- FKT modular onboarding foundation.
-- Additive only: preserve workspaces.modulo and all existing module data.

create table if not exists public.workspace_modules (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  module_slug text not null,
  is_active boolean not null default true,
  activated_at timestamptz not null default now(),
  activated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint workspace_modules_slug_check
    check (module_slug in ('juridico', 'canil', 'dev', 'obras', 'inspect')),
  constraint workspace_modules_workspace_slug_key unique (workspace_id, module_slug)
);

create table if not exists public.user_workspace_preferences (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  active_module_slug text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_workspace_preferences_pkey primary key (workspace_id, user_id),
  constraint user_workspace_preferences_active_module_fk
    foreign key (workspace_id, active_module_slug)
    references public.workspace_modules(workspace_id, module_slug)
    on update cascade on delete set null
);

create table if not exists public.workspace_module_onboarding (
  workspace_id uuid not null,
  module_slug text not null,
  status text not null default 'not_started',
  current_step text,
  started_at timestamptz,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint workspace_module_onboarding_pkey primary key (workspace_id, module_slug),
  constraint workspace_module_onboarding_status_check
    check (status in ('not_started', 'in_progress', 'completed')),
  constraint workspace_module_onboarding_module_fk
    foreign key (workspace_id, module_slug)
    references public.workspace_modules(workspace_id, module_slug)
    on update cascade on delete cascade
);

create index if not exists workspace_modules_active_idx
  on public.workspace_modules (workspace_id, module_slug)
  where is_active;

create index if not exists user_workspace_preferences_user_idx
  on public.user_workspace_preferences (user_id, workspace_id);

alter table public.workspace_modules enable row level security;
alter table public.user_workspace_preferences enable row level security;
alter table public.workspace_module_onboarding enable row level security;

revoke all on public.workspace_modules from anon;
revoke all on public.user_workspace_preferences from anon;
revoke all on public.workspace_module_onboarding from anon;

grant select, insert, update, delete on public.workspace_modules to authenticated;
grant select, insert, update, delete on public.user_workspace_preferences to authenticated;
grant select, insert, update, delete on public.workspace_module_onboarding to authenticated;

grant all on public.workspace_modules to service_role;
grant all on public.user_workspace_preferences to service_role;
grant all on public.workspace_module_onboarding to service_role;

drop policy if exists workspace_modules_select_member on public.workspace_modules;
create policy workspace_modules_select_member
  on public.workspace_modules for select to authenticated
  using (private.workspace_can_read(workspace_id));

drop policy if exists workspace_modules_insert_owner on public.workspace_modules;
create policy workspace_modules_insert_owner
  on public.workspace_modules for insert to authenticated
  with check (private.workspace_is_owner(workspace_id));

drop policy if exists workspace_modules_update_owner on public.workspace_modules;
create policy workspace_modules_update_owner
  on public.workspace_modules for update to authenticated
  using (private.workspace_is_owner(workspace_id))
  with check (private.workspace_is_owner(workspace_id));

drop policy if exists workspace_modules_delete_owner on public.workspace_modules;
create policy workspace_modules_delete_owner
  on public.workspace_modules for delete to authenticated
  using (private.workspace_is_owner(workspace_id));

drop policy if exists user_workspace_preferences_select_member on public.user_workspace_preferences;
create policy user_workspace_preferences_select_member
  on public.user_workspace_preferences for select to authenticated
  using (
    user_id = (select auth.uid())
    and private.workspace_can_read(workspace_id)
  );

drop policy if exists user_workspace_preferences_insert_self on public.user_workspace_preferences;
create policy user_workspace_preferences_insert_self
  on public.user_workspace_preferences for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and private.workspace_can_read(workspace_id)
  );

drop policy if exists user_workspace_preferences_update_self on public.user_workspace_preferences;
create policy user_workspace_preferences_update_self
  on public.user_workspace_preferences for update to authenticated
  using (
    user_id = (select auth.uid())
    and private.workspace_can_read(workspace_id)
  )
  with check (
    user_id = (select auth.uid())
    and private.workspace_can_read(workspace_id)
  );

drop policy if exists user_workspace_preferences_delete_self on public.user_workspace_preferences;
create policy user_workspace_preferences_delete_self
  on public.user_workspace_preferences for delete to authenticated
  using (
    user_id = (select auth.uid())
    and private.workspace_can_read(workspace_id)
  );

drop policy if exists workspace_module_onboarding_select_member on public.workspace_module_onboarding;
create policy workspace_module_onboarding_select_member
  on public.workspace_module_onboarding for select to authenticated
  using (private.workspace_can_read(workspace_id));

drop policy if exists workspace_module_onboarding_insert_owner on public.workspace_module_onboarding;
create policy workspace_module_onboarding_insert_owner
  on public.workspace_module_onboarding for insert to authenticated
  with check (private.workspace_is_owner(workspace_id));

drop policy if exists workspace_module_onboarding_update_owner on public.workspace_module_onboarding;
create policy workspace_module_onboarding_update_owner
  on public.workspace_module_onboarding for update to authenticated
  using (private.workspace_is_owner(workspace_id))
  with check (private.workspace_is_owner(workspace_id));

drop policy if exists workspace_module_onboarding_delete_owner on public.workspace_module_onboarding;
create policy workspace_module_onboarding_delete_owner
  on public.workspace_module_onboarding for delete to authenticated
  using (private.workspace_is_owner(workspace_id));

-- Backfill the legacy selected module as the workspace's initially active module.
insert into public.workspace_modules (workspace_id, module_slug, is_active, activated_by)
select w.id, w.modulo, true, w.user_id
from public.workspaces w
on conflict (workspace_id, module_slug) do nothing;

-- Preserve the existing owner's current module as their personal preference.
insert into public.user_workspace_preferences (workspace_id, user_id, active_module_slug)
select w.id, w.user_id, w.modulo
from public.workspaces w
on conflict (workspace_id, user_id) do nothing;

-- Give existing workspace members the same initial preference without changing
-- the owner's or another member's future independent selection.
insert into public.user_workspace_preferences (workspace_id, user_id, active_module_slug)
select wm.workspace_id, wm.user_id, w.modulo
from public.workspace_members wm
join public.workspaces w on w.id = wm.workspace_id
on conflict (workspace_id, user_id) do nothing;

-- Existing workspaces are treated as already onboarded for their legacy module.
insert into public.workspace_module_onboarding (
  workspace_id, module_slug, status, started_at, completed_at
)
select w.id, w.modulo, 'completed', w.created_at, now()
from public.workspaces w
on conflict (workspace_id, module_slug) do nothing;

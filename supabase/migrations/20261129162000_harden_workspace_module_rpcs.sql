-- Keep public RPCs SECURITY INVOKER; let table RLS enforce the same permissions.
alter function public.create_workspace_with_module(text, text) security invoker;
alter function public.select_workspace_module(uuid, text) security invoker;

-- Match the existing UI contract: owner, admin and editor can activate modules
-- and maintain workspace-level onboarding; viewers remain read-only.
drop policy if exists workspace_modules_insert_owner on public.workspace_modules;
create policy workspace_modules_insert_owner
  on public.workspace_modules for insert to authenticated
  with check (private.workspace_can_write(workspace_id));

drop policy if exists workspace_modules_update_owner on public.workspace_modules;
create policy workspace_modules_update_owner
  on public.workspace_modules for update to authenticated
  using (private.workspace_can_write(workspace_id))
  with check (private.workspace_can_write(workspace_id));

drop policy if exists workspace_module_onboarding_insert_owner on public.workspace_module_onboarding;
create policy workspace_module_onboarding_insert_owner
  on public.workspace_module_onboarding for insert to authenticated
  with check (private.workspace_can_write(workspace_id));

drop policy if exists workspace_module_onboarding_update_owner on public.workspace_module_onboarding;
create policy workspace_module_onboarding_update_owner
  on public.workspace_module_onboarding for update to authenticated
  using (private.workspace_can_write(workspace_id))
  with check (private.workspace_can_write(workspace_id));

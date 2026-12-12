-- Enforce FKT Core trial expiry at the database boundary.
-- Restrictive policies compose with existing workspace/account policies:
-- they cannot be bypassed by another permissive policy granting access.
BEGIN;

DROP POLICY IF EXISTS core_tasks_trial_access_gate ON public.core_tasks;
CREATE POLICY core_tasks_trial_access_gate
  ON public.core_tasks
  AS RESTRICTIVE
  FOR ALL TO authenticated
  USING (private.workspace_core_access_allowed(workspace_id))
  WITH CHECK (private.workspace_core_access_allowed(workspace_id));

DROP POLICY IF EXISTS countdown_events_trial_access_gate ON public.countdown_events;
CREATE POLICY countdown_events_trial_access_gate
  ON public.countdown_events
  AS RESTRICTIVE
  FOR ALL TO authenticated
  USING (private.workspace_core_access_allowed(workspace_id))
  WITH CHECK (private.workspace_core_access_allowed(workspace_id));

COMMENT ON POLICY core_tasks_trial_access_gate ON public.core_tasks IS
  'Bloqueia acesso directo às tarefas Core quando o período gratuito terminou e não existe módulo operacional activo.';
COMMENT ON POLICY countdown_events_trial_access_gate ON public.countdown_events IS
  'Bloqueia acesso directo aos countdowns Core quando o período gratuito terminou e não existe módulo operacional activo.';

COMMIT;

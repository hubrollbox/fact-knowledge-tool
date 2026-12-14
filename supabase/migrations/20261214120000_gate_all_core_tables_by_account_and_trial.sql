-- Apply account eligibility and Core trial expiry gates to every Core-owned table.
-- New Core tables were created after the original account/trial gate migrations.
BEGIN;

DO $core_access_gates$
DECLARE
  _table_name text;
BEGIN
  FOREACH _table_name IN ARRAY ARRAY[
    'core_entities',
    'core_projects',
    'core_project_entities',
    'core_subjects',
    'core_subject_entities',
    'core_subject_projects',
    'core_subject_tasks',
    'core_tasks'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I',
      'fkt_account_access_gate', _table_name);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (private.fkt_account_is_approved()) WITH CHECK (private.fkt_account_is_approved())',
      'fkt_account_access_gate', _table_name
    );

    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I',
      'core_tasks_trial_access_gate', _table_name);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I',
      'core_trial_access_gate', _table_name);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (private.workspace_core_access_allowed(workspace_id)) WITH CHECK (private.workspace_core_access_allowed(workspace_id))',
      'core_trial_access_gate', _table_name
    );
  END LOOP;
END;
$core_access_gates$;

COMMENT ON POLICY fkt_account_access_gate ON public.core_entities IS
  'Bloqueia contas rejeitadas, mantendo o acesso Core para contas pending/approved com membership válida.';
COMMENT ON POLICY core_trial_access_gate ON public.core_entities IS
  'Aplica a validade gratuita do Core também a entidades; workspaces legados e módulos operacionais activos seguem as regras do helper central.';

COMMIT;

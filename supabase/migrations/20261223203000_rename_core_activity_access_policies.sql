-- Rename legacy policy identifiers now that the Core gate is inactivity-based.
BEGIN;

DO $rename_core_activity_policies$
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
    'core_subject_tasks'
  ]
  LOOP
    IF EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = _table_name
        AND policyname = 'core_trial_access_gate'
    ) THEN
      EXECUTE format(
        'ALTER POLICY %I ON public.%I RENAME TO %I',
        'core_trial_access_gate', _table_name, 'core_activity_access_gate'
      );
    END IF;
  END LOOP;
END;
$rename_core_activity_policies$;

DO $rename_core_planner_policies$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'core_tasks'
      AND policyname = 'core_tasks_trial_access_gate'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'core_tasks'
      AND policyname = 'core_tasks_activity_access_gate'
  ) THEN
    ALTER POLICY core_tasks_trial_access_gate ON public.core_tasks
      RENAME TO core_tasks_activity_access_gate;
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'countdown_events'
      AND policyname = 'countdown_events_trial_access_gate'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'countdown_events'
      AND policyname = 'countdown_events_core_access_gate'
  ) THEN
    ALTER POLICY countdown_events_trial_access_gate ON public.countdown_events
      RENAME TO countdown_events_core_access_gate;
  END IF;
END;
$rename_core_planner_policies$;

COMMENT ON POLICY core_tasks_activity_access_gate ON public.core_tasks IS
  'Aplica a elegibilidade do FKT Core por actividade funcional e módulo operacional activo.';
COMMENT ON POLICY countdown_events_core_access_gate ON public.countdown_events IS
  'Aplica a elegibilidade do FKT Core aos countdowns do workspace.';

COMMIT;

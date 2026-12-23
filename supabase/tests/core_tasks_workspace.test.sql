-- Structural and least-privilege checks for the FKT Core Planner.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(1);

SELECT extensions.lives_ok($test$ DO $$
DECLARE
  _policy record;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'core_tasks'
      AND column_name = 'workspace_id' AND is_nullable = 'NO'
  ) THEN RAISE EXCEPTION 'core_tasks.workspace_id must be NOT NULL'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'core_tasks'
      AND column_name = 'related_record_id'
  ) THEN RAISE EXCEPTION 'Optional module record reference is missing'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.core_tasks'::regclass
      AND conname = 'core_tasks_priority_check'
  ) THEN RAISE EXCEPTION 'Priority constraint is missing'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.core_tasks'::regclass
      AND conname = 'core_tasks_status_check'
  ) THEN RAISE EXCEPTION 'Status constraint is missing'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'core_tasks'
      AND policyname = 'core_tasks_select_workspace'
      AND cmd = 'SELECT' AND qual LIKE '%workspace_can_read%'
  ) THEN RAISE EXCEPTION 'Workspace member read policy is missing'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'core_tasks'
      AND policyname = 'core_tasks_insert_workspace'
      AND cmd = 'INSERT' AND with_check LIKE '%workspace_can_write%'
  ) THEN RAISE EXCEPTION 'Workspace writer insert policy is missing'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'core_tasks'
      AND policyname = 'core_tasks_update_workspace'
      AND cmd = 'UPDATE' AND qual LIKE '%workspace_can_write%'
      AND with_check LIKE '%workspace_can_write%'
  ) THEN RAISE EXCEPTION 'Workspace writer update policy is missing'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'core_tasks'
      AND policyname = 'core_tasks_delete_workspace'
      AND cmd = 'DELETE' AND qual LIKE '%workspace_can_write%'
  ) THEN RAISE EXCEPTION 'Workspace writer delete policy is missing'; END IF;

  FOR _policy IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'core_tasks'
      AND policyname <> 'fkt_account_approval_gate'
  LOOP
    IF _policy.policyname NOT IN (
      'core_tasks_select_workspace', 'core_tasks_insert_workspace',
      'core_tasks_update_workspace', 'core_tasks_delete_workspace',
      'core_tasks_activity_access_gate'
    ) THEN RAISE EXCEPTION 'Unexpected policy on core_tasks: %', _policy.policyname; END IF;
  END LOOP;

  IF has_table_privilege('anon', 'public.core_tasks', 'SELECT')
    OR has_table_privilege('anon', 'public.core_tasks', 'INSERT')
    OR has_table_privilege('anon', 'public.core_tasks', 'UPDATE')
    OR has_table_privilege('anon', 'public.core_tasks', 'DELETE') THEN
    RAISE EXCEPTION 'anon retains direct privileges on core_tasks';
  END IF;

  IF NOT has_table_privilege('authenticated', 'public.core_tasks', 'SELECT')
    OR NOT has_table_privilege('authenticated', 'public.core_tasks', 'DELETE') THEN
    RAISE EXCEPTION 'authenticated is missing table-level SELECT or DELETE privileges';
  END IF;

  IF NOT has_column_privilege('authenticated', 'public.core_tasks', 'workspace_id', 'INSERT')
    OR NOT has_column_privilege('authenticated', 'public.core_tasks', 'title', 'INSERT')
    OR NOT has_column_privilege('authenticated', 'public.core_tasks', 'created_by', 'INSERT')
    OR NOT has_column_privilege('authenticated', 'public.core_tasks', 'status', 'UPDATE')
    OR NOT has_column_privilege('authenticated', 'public.core_tasks', 'updated_at', 'UPDATE') THEN
    RAISE EXCEPTION 'authenticated is missing required column-level Planner privileges';
  END IF;
END;
$$ $test$, 'Core Planner tasks are workspace-scoped with least-privilege RLS and grants');

SELECT * FROM finish();
ROLLBACK;

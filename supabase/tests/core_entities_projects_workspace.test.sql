CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(1);

SELECT extensions.lives_ok($test$ DO $$
DECLARE
  _table text;
  _policy_count integer;
BEGIN
  FOREACH _table IN ARRAY ARRAY['core_entities', 'core_projects', 'core_project_entities'] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = _table
        AND column_name = 'workspace_id' AND is_nullable = 'NO'
    ) THEN RAISE EXCEPTION '% must have a required workspace_id', _table; END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname = _table AND c.relrowsecurity
    ) THEN RAISE EXCEPTION '% must have RLS enabled', _table; END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = _table
        AND policyname = _table || '_select_workspace'
        AND cmd = 'SELECT' AND qual LIKE '%workspace_can_read%'
    ) THEN RAISE EXCEPTION '% is missing workspace read policy', _table; END IF;
  END LOOP;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.core_project_entities'::regclass
      AND conname = 'core_project_entities_project_workspace_fk'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.core_project_entities'::regclass
      AND conname = 'core_project_entities_entity_workspace_fk'
  ) THEN
    RAISE EXCEPTION 'Project/entity relations must enforce same-workspace ownership';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'core_entities'
      AND policyname = 'core_entities_insert_workspace'
      AND cmd = 'INSERT' AND with_check LIKE '%workspace_can_write%'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'core_entities'
      AND policyname = 'core_entities_update_workspace'
      AND cmd = 'UPDATE' AND qual LIKE '%workspace_can_write%'
      AND with_check LIKE '%workspace_can_write%'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'core_entities'
      AND policyname = 'core_entities_delete_workspace'
      AND cmd = 'DELETE' AND qual LIKE '%workspace_can_write%'
  ) THEN RAISE EXCEPTION 'Entity write policies are incomplete'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'core_projects'
      AND policyname = 'core_projects_insert_workspace'
      AND cmd = 'INSERT' AND with_check LIKE '%workspace_can_write%'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'core_projects'
      AND policyname = 'core_projects_update_workspace'
      AND cmd = 'UPDATE' AND qual LIKE '%workspace_can_write%'
      AND with_check LIKE '%workspace_can_write%'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'core_projects'
      AND policyname = 'core_projects_delete_workspace'
      AND cmd = 'DELETE' AND qual LIKE '%workspace_can_write%'
  ) THEN RAISE EXCEPTION 'Project write policies are incomplete'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'core_project_entities'
      AND policyname = 'core_project_entities_insert_workspace'
      AND cmd = 'INSERT' AND with_check LIKE '%workspace_can_write%'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'core_project_entities'
      AND policyname = 'core_project_entities_delete_workspace'
      AND cmd = 'DELETE' AND qual LIKE '%workspace_can_write%'
  ) THEN RAISE EXCEPTION 'Project/entity write policies are incomplete'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.core_projects'::regclass
      AND conname = 'core_projects_dates_check'
  ) THEN RAISE EXCEPTION 'Project date order constraint is missing'; END IF;

  IF has_table_privilege('anon', 'public.core_entities', 'SELECT')
    OR has_table_privilege('anon', 'public.core_projects', 'INSERT')
    OR has_table_privilege('anon', 'public.core_project_entities', 'SELECT') THEN
    RAISE EXCEPTION 'anon retains access to Core workspace data';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'save_core_project_with_entities'
      AND NOT p.prosecdef
      AND p.proconfig @> ARRAY['search_path=""']
  ) THEN
    RAISE EXCEPTION 'Atomic project save RPC must be SECURITY INVOKER with an empty search_path';
  END IF;

  IF NOT has_function_privilege(
    'authenticated',
    'public.save_core_project_with_entities(uuid,uuid,text,text,text,date,date,uuid[])',
    'EXECUTE'
  ) OR has_function_privilege(
    'anon',
    'public.save_core_project_with_entities(uuid,uuid,text,text,text,date,date,uuid[])',
    'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'Atomic project save RPC execute grants are incorrect';
  END IF;

  IF NOT has_table_privilege('authenticated', 'public.core_entities', 'SELECT')
    OR NOT has_table_privilege('authenticated', 'public.core_projects', 'SELECT')
    OR NOT has_table_privilege('authenticated', 'public.core_project_entities', 'SELECT') THEN
    RAISE EXCEPTION 'authenticated is missing Core read privileges';
  END IF;
END;
$$ $test$, 'Core entities and projects are workspace-scoped with same-workspace relations and RLS');

SELECT * FROM finish();
ROLLBACK;

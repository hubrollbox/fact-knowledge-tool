CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,created_at,updated_at) VALUES
 ('a8580000-0000-4000-8000-000000000001','authenticated','authenticated','core-project-owner@example.test',now(),now());
UPDATE public.fkt_account_approvals
SET status='approved',reviewed_at=clock_timestamp(),reviewed_by=user_id,
    review_note='Aprovação da fixture de teste'
WHERE status='pending' AND user_id='a8580000-0000-4000-8000-000000000001';

INSERT INTO public.workspaces (id,user_id,modulo,name) VALUES
 ('b8580000-0000-4000-8000-000000000001','a8580000-0000-4000-8000-000000000001','obras','Core project RPC test');

INSERT INTO public.core_entities (id,workspace_id,name,created_by) VALUES
 ('c8580000-0000-4000-8000-000000000001','b8580000-0000-4000-8000-000000000001','Entidade inicial','a8580000-0000-4000-8000-000000000001'),
 ('c8580000-0000-4000-8000-000000000002','b8580000-0000-4000-8000-000000000001','Entidade alternativa','a8580000-0000-4000-8000-000000000001');

SELECT plan(2);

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

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a8580000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a8580000-0000-4000-8000-000000000001","role":"authenticated"}',true);

SELECT extensions.lives_ok($test$ DO $$
DECLARE
  _project_id uuid;
  _caught boolean := false;
BEGIN
  _project_id := public.save_core_project_with_entities(
    'b8580000-0000-4000-8000-000000000001', NULL,
    'Projecto inicial', 'Descrição inicial', 'active',
    DATE '2026-12-01', DATE '2026-12-31',
    ARRAY['c8580000-0000-4000-8000-000000000001']::uuid[]
  );

  IF NOT EXISTS (
    SELECT 1 FROM public.core_project_entities
    WHERE project_id=_project_id AND entity_id='c8580000-0000-4000-8000-000000000001'
  ) THEN RAISE EXCEPTION 'Initial entity association was not created'; END IF;

  BEGIN
    PERFORM public.save_core_project_with_entities(
      'b8580000-0000-4000-8000-000000000001', _project_id,
      'Nome que não deve persistir', 'Descrição alterada', 'active',
      DATE '2026-12-01', DATE '2026-12-31',
      ARRAY['c8580000-0000-4000-8000-000000000099']::uuid[]
    );
  EXCEPTION WHEN foreign_key_violation THEN
    _caught := true;
  END;

  IF NOT _caught THEN RAISE EXCEPTION 'Invalid entity reference was accepted'; END IF;
  IF (SELECT name FROM public.core_projects WHERE id=_project_id) <> 'Projecto inicial' THEN
    RAISE EXCEPTION 'Failed update left project fields partially changed';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.core_project_entities
    WHERE project_id=_project_id AND entity_id='c8580000-0000-4000-8000-000000000001'
  ) OR EXISTS (
    SELECT 1 FROM public.core_project_entities
    WHERE project_id=_project_id AND entity_id='c8580000-0000-4000-8000-000000000099'
  ) THEN RAISE EXCEPTION 'Failed update did not roll back entity associations'; END IF;

  PERFORM public.save_core_project_with_entities(
    'b8580000-0000-4000-8000-000000000001', _project_id,
    'Projecto actualizado', 'Descrição actualizada', 'active',
    DATE '2026-12-02', DATE '2026-12-30',
    ARRAY['c8580000-0000-4000-8000-000000000002']::uuid[]
  );

  IF (SELECT name FROM public.core_projects WHERE id=_project_id) <> 'Projecto actualizado'
    OR EXISTS (SELECT 1 FROM public.core_project_entities WHERE project_id=_project_id AND entity_id='c8580000-0000-4000-8000-000000000001')
    OR NOT EXISTS (SELECT 1 FROM public.core_project_entities WHERE project_id=_project_id AND entity_id='c8580000-0000-4000-8000-000000000002') THEN
    RAISE EXCEPTION 'Successful update did not replace project and entity association atomically';
  END IF;
END;
$$ $test$, 'authenticated owner creates and updates projects atomically; failed association replacement rolls back');

RESET ROLE;

SELECT * FROM finish();
ROLLBACK;

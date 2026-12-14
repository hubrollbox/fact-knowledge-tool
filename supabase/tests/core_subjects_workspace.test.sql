CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,created_at,updated_at) VALUES
 ('a8590000-0000-4000-8000-000000000001','authenticated','authenticated','core-subject-owner@example.test',now(),now()),
 ('a8590000-0000-4000-8000-000000000002','authenticated','authenticated','core-subject-other@example.test',now(),now());
UPDATE public.fkt_account_approvals
SET status='approved',reviewed_at=clock_timestamp(),reviewed_by=user_id,
    review_note='Aprovação da fixture de teste'
WHERE status='pending' AND user_id IN (
 'a8590000-0000-4000-8000-000000000001',
 'a8590000-0000-4000-8000-000000000002'
);

INSERT INTO public.workspaces (id,user_id,modulo,name) VALUES
 ('b8590000-0000-4000-8000-000000000001','a8590000-0000-4000-8000-000000000001','obras','Core subject test'),
 ('b8590000-0000-4000-8000-000000000002','a8590000-0000-4000-8000-000000000002','obras','Other workspace');
INSERT INTO public.core_entities (id,workspace_id,name,created_by) VALUES
 ('c8590000-0000-4000-8000-000000000001','b8590000-0000-4000-8000-000000000001','Entidade do assunto','a8590000-0000-4000-8000-000000000001'),
 ('c8590000-0000-4000-8000-000000000002','b8590000-0000-4000-8000-000000000002','Entidade externa','a8590000-0000-4000-8000-000000000002');

INSERT INTO public.core_tasks (id,workspace_id,title,created_by) VALUES
 ('f8590000-0000-4000-8000-000000000001','b8590000-0000-4000-8000-000000000001',
  'Tarefa associada','a8590000-0000-4000-8000-000000000001');

SELECT plan(2);

SELECT extensions.lives_ok($test$ DO $$
DECLARE
  _table text;
BEGIN
  FOREACH _table IN ARRAY ARRAY[
    'core_subjects', 'core_subject_entities', 'core_subject_projects', 'core_subject_tasks'
  ] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema='public' AND table_name=_table
        AND column_name='workspace_id' AND is_nullable='NO'
    ) THEN RAISE EXCEPTION '% must have required workspace_id', _table; END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND c.relname=_table AND c.relrowsecurity
    ) THEN RAISE EXCEPTION '% must have RLS enabled', _table; END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname='public' AND tablename=_table
        AND policyname=_table || '_select_workspace'
        AND cmd='SELECT' AND qual LIKE '%workspace_can_read%'
    ) THEN RAISE EXCEPTION '% is missing workspace read policy', _table; END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname='public' AND tablename=_table
        AND policyname=_table || '_insert_workspace'
        AND cmd='INSERT' AND with_check LIKE '%workspace_can_write%'
    ) THEN RAISE EXCEPTION '% is missing workspace write policy', _table; END IF;
  END LOOP;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.core_subject_entities'::regclass AND conname='core_subject_entities_entity_workspace_fk')
    OR NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.core_subject_projects'::regclass AND conname='core_subject_projects_project_workspace_fk')
    OR NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.core_subject_tasks'::regclass AND conname='core_subject_tasks_task_workspace_fk') THEN
    RAISE EXCEPTION 'Subject links must enforce same-workspace ownership';
  END IF;

  IF has_table_privilege('anon','public.core_subjects','SELECT')
    OR has_table_privilege('anon','public.core_subject_entities','INSERT')
    OR has_table_privilege('anon','public.core_subject_projects','SELECT')
    OR has_table_privilege('anon','public.core_subject_tasks','SELECT') THEN
    RAISE EXCEPTION 'anon retains access to workspace subjects';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname='save_core_subject_with_links'
      AND NOT p.prosecdef AND p.proconfig @> ARRAY['search_path=""']
  ) THEN RAISE EXCEPTION 'Subject save RPC must be SECURITY INVOKER with an empty search_path'; END IF;

  IF NOT has_function_privilege(
    'authenticated',
    'public.save_core_subject_with_links(uuid,uuid,text,text,text,text,text,uuid[],uuid[],uuid[])',
    'EXECUTE'
  ) OR has_function_privilege(
    'anon',
    'public.save_core_subject_with_links(uuid,uuid,text,text,text,text,text,uuid[],uuid[],uuid[])',
    'EXECUTE'
  ) THEN RAISE EXCEPTION 'Subject save RPC execute grants are incorrect'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='core_subjects'
      AND column_name='start_date' AND data_type='date'
  ) OR NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='core_subjects'
      AND column_name='due_date' AND data_type='date'
  ) THEN RAISE EXCEPTION 'Subject start and due dates must be date columns'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname='save_core_subject_with_links_and_dates'
      AND NOT p.prosecdef AND p.proconfig @> ARRAY['search_path=""']
  ) THEN RAISE EXCEPTION 'Subject dates RPC must be SECURITY INVOKER with an empty search_path'; END IF;

  IF NOT has_function_privilege(
    'authenticated',
    'public.save_core_subject_with_links_and_dates(uuid,uuid,text,text,text,text,text,date,date,uuid[],uuid[],uuid[])',
    'EXECUTE'
  ) OR has_function_privilege(
    'anon',
    'public.save_core_subject_with_links_and_dates(uuid,uuid,text,text,text,text,text,date,date,uuid[],uuid[],uuid[])',
    'EXECUTE'
  ) THEN RAISE EXCEPTION 'Subject dates RPC execute grants are incorrect'; END IF;
END;
$$ $test$, 'Core subjects and all cross-links enforce workspace RLS and same-workspace foreign keys');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a8590000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a8590000-0000-4000-8000-000000000001","role":"authenticated"}',true);

SELECT extensions.lives_ok($test$ DO $$
DECLARE
  _subject uuid;
  _project uuid;
  _caught boolean := false;
BEGIN
  INSERT INTO public.core_projects (workspace_id,name,created_by)
  VALUES ('b8590000-0000-4000-8000-000000000001',
    'Projecto associado','a8590000-0000-4000-8000-000000000001')
  RETURNING id INTO _project;
  SELECT public.save_core_subject_with_links_and_dates(
    'b8590000-0000-4000-8000-000000000001', NULL, 'Assunto transversal',
    'Ligação entre entidade, projecto e tarefa', 'general', 'open', 'REF-001',
    DATE '2026-01-10', DATE '2026-02-10',
    ARRAY['c8590000-0000-4000-8000-000000000001']::uuid[],
    ARRAY[_project]::uuid[],
    ARRAY['f8590000-0000-4000-8000-000000000001']::uuid[]
  ) INTO _subject;

  IF (SELECT start_date FROM public.core_subjects WHERE id = _subject) IS DISTINCT FROM DATE '2026-01-10'
    OR (SELECT due_date FROM public.core_subjects WHERE id = _subject) IS DISTINCT FROM DATE '2026-02-10' THEN
    RAISE EXCEPTION 'Subject dates were not persisted';
  END IF;

  BEGIN
    UPDATE public.core_subjects
    SET start_date = DATE '2026-03-01', due_date = DATE '2026-02-01'
    WHERE id = _subject;
  EXCEPTION WHEN check_violation THEN
    _caught := true;
  END;
  IF NOT _caught THEN RAISE EXCEPTION 'Invalid subject date order was accepted'; END IF;
  _caught := false;

  BEGIN
    PERFORM public.save_core_subject_with_links(
      'b8590000-0000-4000-8000-000000000001', _subject, 'Nome que não deve persistir',
      'Descrição alterada', 'general', 'in_progress', 'REF-002',
      ARRAY['c8590000-0000-4000-8000-000000000002']::uuid[],
      ARRAY[_project]::uuid[],
      ARRAY['f8590000-0000-4000-8000-000000000001']::uuid[]
    );
  EXCEPTION WHEN foreign_key_violation THEN
    _caught := true;
  END;

  IF NOT _caught THEN RAISE EXCEPTION 'Cross-workspace entity link was accepted'; END IF;
  IF (SELECT title FROM public.core_subjects WHERE id=_subject) <> 'Assunto transversal'
    OR (SELECT count(*) FROM public.core_subject_entities WHERE subject_id=_subject) <> 1
    OR (SELECT count(*) FROM public.core_subject_projects WHERE subject_id=_subject) <> 1
    OR (SELECT count(*) FROM public.core_subject_tasks WHERE subject_id=_subject) <> 1 THEN
    RAISE EXCEPTION 'Failed save did not roll back subject and all relations';
  END IF;
END;
$$ $test$, 'Workspace owner saves subjects and all links atomically; invalid cross-workspace links roll back');

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;

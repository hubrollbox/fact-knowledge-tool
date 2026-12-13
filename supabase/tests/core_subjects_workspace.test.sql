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
END;
$$ $test$, 'Core subjects and all cross-links enforce workspace RLS and same-workspace foreign keys');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a8590000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a8590000-0000-4000-8000-000000000001","role":"authenticated"}',true);

SELECT extensions.lives_ok($test$ DO $$
DECLARE
  _subject uuid := 'd8590000-0000-4000-8000-000000000001';
  _caught boolean := false;
BEGIN
  INSERT INTO public.core_subjects (id,workspace_id,title,description,created_by)
  VALUES (_subject,'b8590000-0000-4000-8000-000000000001','Assunto transversal',
    'Ligação entre entidade, projecto e tarefa','a8590000-0000-4000-8000-000000000001');

  INSERT INTO public.core_projects (id,workspace_id,name,created_by)
  VALUES ('e8590000-0000-4000-8000-000000000001','b8590000-0000-4000-8000-000000000001',
    'Projecto associado','a8590000-0000-4000-8000-000000000001');
  INSERT INTO public.core_tasks (id,workspace_id,title,created_by)
  VALUES ('f8590000-0000-4000-8000-000000000001','b8590000-0000-4000-8000-000000000001',
    'Tarefa associada','a8590000-0000-4000-8000-000000000001');

  INSERT INTO public.core_subject_entities (workspace_id,subject_id,entity_id,created_by)
  VALUES ('b8590000-0000-4000-8000-000000000001',_subject,
    'c8590000-0000-4000-8000-000000000001','a8590000-0000-4000-8000-000000000001');
  INSERT INTO public.core_subject_projects (workspace_id,subject_id,project_id,created_by)
  VALUES ('b8590000-0000-4000-8000-000000000001',_subject,
    'e8590000-0000-4000-8000-000000000001','a8590000-0000-4000-8000-000000000001');
  INSERT INTO public.core_subject_tasks (workspace_id,subject_id,task_id,created_by)
  VALUES ('b8590000-0000-4000-8000-000000000001',_subject,
    'f8590000-0000-4000-8000-000000000001','a8590000-0000-4000-8000-000000000001');

  BEGIN
    INSERT INTO public.core_subject_entities (workspace_id,subject_id,entity_id,created_by)
    VALUES ('b8590000-0000-4000-8000-000000000001',_subject,
      'c8590000-0000-4000-8000-000000000002','a8590000-0000-4000-8000-000000000001');
  EXCEPTION WHEN foreign_key_violation THEN
    _caught := true;
  END;

  IF NOT _caught THEN RAISE EXCEPTION 'Cross-workspace entity link was accepted'; END IF;
  IF (SELECT count(*) FROM public.core_subject_entities WHERE subject_id=_subject) <> 1
    OR (SELECT count(*) FROM public.core_subject_projects WHERE subject_id=_subject) <> 1
    OR (SELECT count(*) FROM public.core_subject_tasks WHERE subject_id=_subject) <> 1 THEN
    RAISE EXCEPTION 'Expected one valid relation of each type';
  END IF;
END;
$$ $test$, 'Workspace owner creates a subject and links entities, projects and tasks without cross-workspace access');

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;

-- Behavioural isolation tests for shared Core tasks across workspaces.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a9270000-0000-4000-8000-000000000001','authenticated','authenticated','core-task-a@example.test','{}'::jsonb,now(),now()),
 ('a9270000-0000-4000-8000-000000000002','authenticated','authenticated','core-task-b@example.test','{}'::jsonb,now(),now());

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES
 ('b9270000-0000-4000-8000-000000000001','a9270000-0000-4000-8000-000000000001','obras','Core tasks workspace A'),
 ('b9270000-0000-4000-8000-000000000002','a9270000-0000-4000-8000-000000000002','obras','Core tasks workspace B');

-- Seed one task per tenant as the migration/test owner, before switching to authenticated.
INSERT INTO public.core_tasks (id,workspace_id,title,created_by)
VALUES
 ('c9270000-0000-4000-8000-000000000001','b9270000-0000-4000-8000-000000000001','Tarefa privada A','a9270000-0000-4000-8000-000000000001'),
 ('c9270000-0000-4000-8000-000000000002','b9270000-0000-4000-8000-000000000002','Tarefa privada B','a9270000-0000-4000-8000-000000000002');

SELECT plan(7);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9270000-0000-4000-8000-000000000001',true);

SELECT is(
  (SELECT count(*)::integer FROM public.core_tasks),
  1,
  'Workspace A só consulta as suas tarefas'
);
SELECT is(
  (SELECT count(*)::integer FROM public.core_tasks WHERE id='c9270000-0000-4000-8000-000000000002'),
  0,
  'Workspace A não recebe a tarefa do workspace B'
);
CREATE TEMP TABLE core_task_isolation_dml_results (
  operation text PRIMARY KEY,
  affected integer NOT NULL
);

DO $$
DECLARE
  affected integer;
BEGIN
  UPDATE public.core_tasks SET title='Alteração indevida'
  WHERE id='c9270000-0000-4000-8000-000000000002';
  GET DIAGNOSTICS affected = ROW_COUNT;
  INSERT INTO core_task_isolation_dml_results VALUES ('update', affected);

  DELETE FROM public.core_tasks
  WHERE id='c9270000-0000-4000-8000-000000000002';
  GET DIAGNOSTICS affected = ROW_COUNT;
  INSERT INTO core_task_isolation_dml_results VALUES ('delete', affected);
END
$$;

SELECT is(
  (SELECT affected FROM core_task_isolation_dml_results WHERE operation='update'),
  0,
  'Workspace A não consegue alterar tarefas do workspace B'
);
SELECT is(
  (SELECT affected FROM core_task_isolation_dml_results WHERE operation='delete'),
  0,
  'Workspace A não consegue eliminar tarefas do workspace B'
);

SELECT throws_ok(
  $$INSERT INTO public.core_tasks (workspace_id,title)
    VALUES ('b9270000-0000-4000-8000-000000000002','Inserção cross-workspace')$$,
  '42501',
  NULL,
  'Workspace A não consegue criar tarefas no workspace B'
);

SELECT set_config('request.jwt.claim.sub','a9270000-0000-4000-8000-000000000002',true);
SELECT is(
  (SELECT count(*)::integer FROM public.core_tasks),
  1,
  'Workspace B só consulta as suas tarefas'
);
SELECT is(
  (SELECT count(*)::integer FROM public.core_tasks WHERE id='c9270000-0000-4000-8000-000000000001'),
  0,
  'Workspace B não recebe a tarefa do workspace A'
);

SELECT * FROM finish();
ROLLBACK;

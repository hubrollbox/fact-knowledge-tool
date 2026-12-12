-- Behavioural isolation tests for shared Core tasks across workspaces.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a9270000-0000-4000-8000-000000000001','authenticated','authenticated','core-task-a@example.test','{}'::jsonb,now(),now()),
 ('a9270000-0000-4000-8000-000000000002','authenticated','authenticated','core-task-b@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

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
DO $$
DECLARE
  affected integer;
BEGIN
  UPDATE public.core_tasks SET title='Alteração indevida'
  WHERE id='c9270000-0000-4000-8000-000000000002';
  GET DIAGNOSTICS affected = ROW_COUNT;
  PERFORM set_config('test.core_task_update_count', affected::text, true);

  DELETE FROM public.core_tasks
  WHERE id='c9270000-0000-4000-8000-000000000002';
  GET DIAGNOSTICS affected = ROW_COUNT;
  PERFORM set_config('test.core_task_delete_count', affected::text, true);
END
$$;

SELECT is(
  current_setting('test.core_task_update_count')::integer,
  0,
  'Workspace A não consegue alterar tarefas do workspace B'
);
SELECT is(
  current_setting('test.core_task_delete_count')::integer,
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

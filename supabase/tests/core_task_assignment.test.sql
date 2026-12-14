CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a9400000-0000-4000-8000-000000000001','authenticated','authenticated','core-assign-owner@example.test','{}'::jsonb,now(),now()),
 ('a9400000-0000-4000-8000-000000000002','authenticated','authenticated','core-assign-editor@example.test','{}'::jsonb,now(),now()),
 ('a9400000-0000-4000-8000-000000000003','authenticated','authenticated','core-assign-viewer@example.test','{}'::jsonb,now(),now());

UPDATE public.fkt_account_approvals
SET status='approved', reviewed_at=clock_timestamp(), reviewed_by=user_id,
    review_note='Aprovação da fixture de teste'
WHERE user_id IN (
  'a9400000-0000-4000-8000-000000000001',
  'a9400000-0000-4000-8000-000000000002',
  'a9400000-0000-4000-8000-000000000003'
);

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('b9400000-0000-4000-8000-000000000001',
        'a9400000-0000-4000-8000-000000000001','obras','Core task assignment');

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES
 ('b9400000-0000-4000-8000-000000000001','a9400000-0000-4000-8000-000000000002','editor'),
 ('b9400000-0000-4000-8000-000000000001','a9400000-0000-4000-8000-000000000003','viewer');

INSERT INTO public.user_profiles (user_id,display_name)
VALUES
 ('a9400000-0000-4000-8000-000000000001','Proprietário Teste'),
 ('a9400000-0000-4000-8000-000000000002','Editora Teste'),
 ('a9400000-0000-4000-8000-000000000003','Viewer Teste');

INSERT INTO public.core_tasks (id,workspace_id,title,created_by)
VALUES ('c9400000-0000-4000-8000-000000000001',
        'b9400000-0000-4000-8000-000000000001',
        'Tarefa atribuível','a9400000-0000-4000-8000-000000000001');

SELECT plan(12);

SELECT has_column('public','core_tasks','assigned_to',
  'Tarefas Core têm campo de responsável');
SELECT has_function('public','fkt_core_task_assignees',ARRAY['uuid'],
  'RPC de membros elegíveis existe');
SELECT has_trigger('public','core_tasks','core_tasks_validate_assignee',
  'Trigger de validação de destinatário existe');
SELECT ok(
  has_trigger('public','workspace_members','workspace_members_clear_core_task_assignment'),
  'Remoção/rebaixamento de Editor limpa atribuições'
);
SELECT ok(
  has_function_privilege('authenticated','public.fkt_core_task_assignees(uuid)','EXECUTE')
  AND NOT has_function_privilege('anon','public.fkt_core_task_assignees(uuid)','EXECUTE'),
  'A RPC de membros elegíveis só é executável por utilizadores autenticados'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9400000-0000-4000-8000-000000000001',true);

SELECT is(
  (SELECT count(*)::integer FROM public.fkt_core_task_assignees('b9400000-0000-4000-8000-000000000001')),
  2,
  'A lista de atribuição contém Owner e Editor, excluindo Viewer'
);
SELECT is(
  (SELECT count(*)::integer FROM public.fkt_core_task_assignees('b9400000-0000-4000-8000-000000000001')
   WHERE display_name IN ('Proprietário Teste','Editora Teste')),
  2,
  'A lista apresenta nomes de perfil, não emails nem UUIDs'
);

UPDATE public.core_tasks
SET assigned_to='a9400000-0000-4000-8000-000000000002'
WHERE id='c9400000-0000-4000-8000-000000000001';

SELECT is(
  (SELECT assigned_to FROM public.core_tasks WHERE id='c9400000-0000-4000-8000-000000000001'),
  'a9400000-0000-4000-8000-000000000002'::uuid,
  'Owner pode atribuir tarefa a Editor do mesmo workspace'
);

SELECT throws_ok(
  $query$UPDATE public.core_tasks
    SET assigned_to='a9400000-0000-4000-8000-000000000003'
    WHERE id='c9400000-0000-4000-8000-000000000001$query$,
  '23514',
  NULL,
  'Atribuição a Viewer é rejeitada pela base de dados'
);

SELECT set_config('request.jwt.claim.sub','a9400000-0000-4000-8000-000000000002',true);
SELECT lives_ok(
  $query$UPDATE public.core_tasks
    SET assigned_to='a9400000-0000-4000-8000-000000000001'
    WHERE id='c9400000-0000-4000-8000-000000000001$query$,
  'Editor pode atribuir tarefa ao Owner do mesmo workspace'
);
SELECT is(
  (SELECT assigned_to FROM public.core_tasks WHERE id='c9400000-0000-4000-8000-000000000001'),
  'a9400000-0000-4000-8000-000000000001'::uuid,
  'A atribuição feita pelo Editor fica registada'
);

RESET ROLE;
UPDATE public.core_tasks
SET assigned_to='a9400000-0000-4000-8000-000000000002'
WHERE id='c9400000-0000-4000-8000-000000000001';

DELETE FROM public.workspace_members
WHERE workspace_id='b9400000-0000-4000-8000-000000000001'
  AND user_id='a9400000-0000-4000-8000-000000000002';

SELECT is(
  (SELECT assigned_to FROM public.core_tasks WHERE id='c9400000-0000-4000-8000-000000000001'),
  NULL::uuid,
  'Remover Editor limpa a atribuição sem deixar referência inválida'
);

SELECT * FROM finish();
ROLLBACK;

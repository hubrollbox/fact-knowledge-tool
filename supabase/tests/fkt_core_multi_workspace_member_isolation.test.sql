-- Removing a shared member from one workspace must not affect another workspace.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id, aud, role, email, created_at, updated_at)
VALUES
  ('a6290000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'multi-owner-a@example.test', now(), now()),
  ('a6290000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'multi-owner-b@example.test', now(), now()),
  ('a6290000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'multi-shared-editor@example.test', now(), now());

UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE 'multi-%@example.test');

INSERT INTO public.workspaces (id, user_id, modulo, name)
VALUES
  ('b6290000-0000-4000-8000-000000000001', 'a6290000-0000-4000-8000-000000000001', 'core', 'Multi-workspace A'),
  ('b6290000-0000-4000-8000-000000000002', 'a6290000-0000-4000-8000-000000000002', 'core', 'Multi-workspace B');

INSERT INTO public.workspace_members (workspace_id, user_id, role)
VALUES
  ('b6290000-0000-4000-8000-000000000001', 'a6290000-0000-4000-8000-000000000003', 'editor'),
  ('b6290000-0000-4000-8000-000000000002', 'a6290000-0000-4000-8000-000000000003', 'editor');

INSERT INTO public.core_tasks (id, workspace_id, title, created_by, assigned_to)
VALUES
  ('c6290000-0000-4000-8000-000000000001', 'b6290000-0000-4000-8000-000000000001', 'Tarefa A preservada', 'a6290000-0000-4000-8000-000000000001', 'a6290000-0000-4000-8000-000000000003'),
  ('c6290000-0000-4000-8000-000000000002', 'b6290000-0000-4000-8000-000000000002', 'Tarefa B preservada', 'a6290000-0000-4000-8000-000000000002', 'a6290000-0000-4000-8000-000000000003');

SELECT plan(8);

SELECT is(
  public.remove_core_workspace_member(
    'b6290000-0000-4000-8000-000000000001',
    'a6290000-0000-4000-8000-000000000003'
  ),
  'a6290000-0000-4000-8000-000000000003'::uuid,
  'O membro partilhado é removido do workspace seleccionado'
);

SELECT is(
  (SELECT count(*)::integer FROM public.workspace_members
   WHERE workspace_id = 'b6290000-0000-4000-8000-000000000001'
     AND user_id = 'a6290000-0000-4000-8000-000000000003'),
  0,
  'A membership é removida apenas do workspace A'
);

SELECT is(
  (SELECT role FROM public.workspace_members
   WHERE workspace_id = 'b6290000-0000-4000-8000-000000000002'
     AND user_id = 'a6290000-0000-4000-8000-000000000003'),
  'editor',
  'A membership do mesmo utilizador no workspace B permanece intacta'
);

SELECT is(
  (SELECT count(*)::integer FROM public.core_tasks
   WHERE id IN ('c6290000-0000-4000-8000-000000000001', 'c6290000-0000-4000-8000-000000000002')),
  2,
  'A remoção do membro não elimina dados dos dois workspaces'
);

SELECT is(
  (SELECT assigned_to FROM public.core_tasks WHERE id = 'c6290000-0000-4000-8000-000000000001'),
  NULL::uuid,
  'A tarefa do workspace A fica sem atribuição após a remoção do Editor'
);

SELECT is(
  (SELECT assigned_to FROM public.core_tasks WHERE id = 'c6290000-0000-4000-8000-000000000002'),
  'a6290000-0000-4000-8000-000000000003'::uuid,
  'A atribuição da tarefa no workspace B permanece intacta'
);

SELECT is(
  (SELECT user_id FROM public.workspaces WHERE id = 'b6290000-0000-4000-8000-000000000001'),
  'a6290000-0000-4000-8000-000000000001'::uuid,
  'A titularidade do workspace A não é alterada'
);

SELECT is(
  (SELECT user_id FROM public.workspaces WHERE id = 'b6290000-0000-4000-8000-000000000002'),
  'a6290000-0000-4000-8000-000000000002'::uuid,
  'A titularidade do workspace B não é alterada'
);

SELECT * FROM finish();
ROLLBACK;

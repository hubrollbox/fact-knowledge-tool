-- Regression tests for server-authoritative Works budget approver assignment.
-- All fixtures are transaction-scoped and rolled back.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at) VALUES
 ('a6080000-0000-4000-8000-000000000001','authenticated','authenticated','works-approver-owner@example.test','{}'::jsonb,now(),now()),
 ('a6080000-0000-4000-8000-000000000002','authenticated','authenticated','works-approver-editor-one@example.test','{}'::jsonb,now(),now()),
 ('a6080000-0000-4000-8000-000000000003','authenticated','authenticated','works-approver-editor-two@example.test','{}'::jsonb,now(),now()),
 ('a6080000-0000-4000-8000-000000000004','authenticated','authenticated','works-approver-outsider@example.test','{}'::jsonb,now(),now()),
 ('a6080000-0000-4000-8000-000000000005','authenticated','authenticated','works-approver-admin-fixture@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

-- Reuse the provisioned singleton if the local test database already has one.
DO $admin_fixture$
DECLARE
  v_admin uuid;
BEGIN
  SELECT ga.user_id INTO v_admin
  FROM public.fkt_global_admins ga
  LIMIT 1;

  IF v_admin IS NULL THEN
    UPDATE auth.users SET email_confirmed_at = now() WHERE id = 'a6080000-0000-4000-8000-000000000005';

INSERT INTO public.fkt_global_admins (user_id,note)
    VALUES ('a6080000-0000-4000-8000-000000000005','Works approver authority test')
    RETURNING user_id INTO v_admin;
  END IF;

  PERFORM set_config('fkt.test.works_approver_admin_id',v_admin::text,true);
END;
$admin_fixture$;

INSERT INTO public.workspaces (id,user_id,modulo,name) VALUES
 ('b6080000-0000-4000-8000-000000000001','a6080000-0000-4000-8000-000000000001','obras','Works approver authority test');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active)
VALUES ('b6080000-0000-4000-8000-000000000001','obras',true);

INSERT INTO public.workspace_members (workspace_id,user_id,role) VALUES
 ('b6080000-0000-4000-8000-000000000001','a6080000-0000-4000-8000-000000000002','editor'),
 ('b6080000-0000-4000-8000-000000000001','a6080000-0000-4000-8000-000000000003','editor');

INSERT INTO public.obras (id,workspace_id,nome) VALUES
 ('c6080000-0000-4000-8000-000000000001','b6080000-0000-4000-8000-000000000001','Obra de teste');

SELECT plan(18);

SELECT ok(
  has_table_privilege('authenticated','public.obras_orcamento_aprovadores','SELECT'),
  'Authenticated users retain SELECT on approver assignments'
);
SELECT ok(
  NOT has_table_privilege('authenticated','public.obras_orcamento_aprovadores','INSERT')
  AND NOT has_table_privilege('authenticated','public.obras_orcamento_aprovadores','UPDATE')
  AND NOT has_table_privilege('authenticated','public.obras_orcamento_aprovadores','DELETE'),
  'Authenticated users cannot write approver assignments directly'
);
SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public'
      AND tablename='obras_orcamento_aprovadores'
      AND policyname <> 'fkt_account_approval_gate'
      AND permissive = 'PERMISSIVE'
      AND cmd IN ('INSERT','UPDATE','DELETE','ALL')
  ),
  'No direct write RLS policy remains for approver assignments'
);
SELECT ok(
  NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.works_assign_budget_approver(uuid,uuid,uuid)'::regprocedure),
  'The exposed PostgREST RPC is SECURITY INVOKER'
);
SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid='private.works_assign_budget_approver(uuid,uuid,uuid)'::regprocedure)
  AND coalesce(array_to_string((SELECT proconfig FROM pg_proc WHERE oid='private.works_assign_budget_approver(uuid,uuid,uuid)'::regprocedure),','),'') LIKE '%search_path=""%',
  'The private implementation is SECURITY DEFINER with a pinned empty search_path'
);
SELECT ok(
  has_function_privilege('authenticated','public.works_assign_budget_approver(uuid,uuid,uuid)','EXECUTE')
  AND NOT has_function_privilege('anon','public.works_assign_budget_approver(uuid,uuid,uuid)','EXECUTE'),
  'Only authenticated callers can execute the public assignment RPC'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a6080000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a6080000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT lives_ok(
  $$ SELECT public.works_assign_budget_approver(
    'b6080000-0000-4000-8000-000000000001',
    'c6080000-0000-4000-8000-000000000001',
    'a6080000-0000-4000-8000-000000000002'
  ) $$,
  'The workspace owner can assign an editor as budget approver'
);
SELECT throws_ok(
  $$ SELECT public.works_assign_budget_approver(
    'b6080000-0000-4000-8000-000000000001',
    'c6080000-0000-4000-8000-000000000001',
    'a6080000-0000-4000-8000-000000000001'
  ) $$,
  '42501',
  'Não pode designar-se a si próprio como aprovador',
  'The workspace owner cannot appoint themselves'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a6080000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a6080000-0000-4000-8000-000000000002","role":"authenticated"}',true);
SELECT throws_ok(
  $$ SELECT public.works_assign_budget_approver(
    'b6080000-0000-4000-8000-000000000001',
    'c6080000-0000-4000-8000-000000000001',
    'a6080000-0000-4000-8000-000000000003'
  ) $$,
  '42501',
  'Apenas o proprietário do workspace ou o Administrador Global pode designar o aprovador',
  'A workspace editor cannot assign another approver'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a6080000-0000-4000-8000-000000000004',true);
SELECT set_config('request.jwt.claims','{"sub":"a6080000-0000-4000-8000-000000000004","role":"authenticated"}',true);
SELECT throws_ok(
  $$ SELECT public.works_assign_budget_approver(
    'b6080000-0000-4000-8000-000000000001',
    'c6080000-0000-4000-8000-000000000001',
    'a6080000-0000-4000-8000-000000000002'
  ) $$,
  '42501',
  'Apenas o proprietário do workspace ou o Administrador Global pode designar o aprovador',
  'A user outside the workspace cannot assign an approver'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a6080000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a6080000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT throws_ok(
  $$ SELECT public.works_assign_budget_approver(
    'b6080000-0000-4000-8000-000000000001',
    'c6080000-0000-4000-8000-000000000001',
    'a6080000-0000-4000-8000-000000000004'
  ) $$,
  '42501',
  'O aprovador tem de ser proprietário ou editor do workspace',
  'The owner cannot appoint a user who is not an owner or editor member'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub',current_setting('fkt.test.works_approver_admin_id'),true);
SELECT set_config(
  'request.jwt.claims',
  jsonb_build_object('sub',current_setting('fkt.test.works_approver_admin_id'),'role','authenticated')::text,
  true
);
SELECT lives_ok(
  $$ SELECT public.works_assign_budget_approver(
    'b6080000-0000-4000-8000-000000000001',
    'c6080000-0000-4000-8000-000000000001',
    'a6080000-0000-4000-8000-000000000003'
  ) $$,
  'The Global Admin can assign an approver without workspace membership'
);
RESET ROLE;

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM public.workspace_members
    WHERE workspace_id='b6080000-0000-4000-8000-000000000001'
      AND user_id=current_setting('fkt.test.works_approver_admin_id')::uuid
  ),
  'The Global Admin fixture is not a member of the target workspace'
);
SELECT is(
  (SELECT user_id FROM public.obras_orcamento_aprovadores
   WHERE workspace_id='b6080000-0000-4000-8000-000000000001'
     AND obra_id='c6080000-0000-4000-8000-000000000001'),
  'a6080000-0000-4000-8000-000000000003'::uuid,
  'The Global Admin assignment is persisted for the requested workspace member'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub',current_setting('fkt.test.works_approver_admin_id'),true);
SELECT set_config(
  'request.jwt.claims',
  jsonb_build_object('sub',current_setting('fkt.test.works_approver_admin_id'),'role','authenticated')::text,
  true
);
SELECT lives_ok(
  $$ SELECT public.works_assign_budget_approver(
    'b6080000-0000-4000-8000-000000000001',
    'c6080000-0000-4000-8000-000000000001',
    NULL
  ) $$,
  'The Global Admin can remove an approver without workspace membership'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a6080000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a6080000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT lives_ok(
  $$ SELECT public.works_assign_budget_approver(
    'b6080000-0000-4000-8000-000000000001',
    'c6080000-0000-4000-8000-000000000001',
    'a6080000-0000-4000-8000-000000000002'
  ) $$,
  'The workspace owner can reassign an approver'
);
SELECT lives_ok(
  $$ SELECT public.works_assign_budget_approver(
    'b6080000-0000-4000-8000-000000000001',
    'c6080000-0000-4000-8000-000000000001',
    NULL
  ) $$,
  'The workspace owner can remove the approver'
);
RESET ROLE;

SELECT is_empty(
  $$ SELECT 1 FROM public.obras_orcamento_aprovadores
     WHERE workspace_id='b6080000-0000-4000-8000-000000000001'
       AND obra_id='c6080000-0000-4000-8000-000000000001' $$,
  'Approver removal leaves no assignment row'
);

SELECT * FROM finish();
ROLLBACK;

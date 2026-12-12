-- FKT Perito: assignment RPC authorization and invariants.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(15);

SELECT ok(
  to_regprocedure('public.perito_assign_inspection(uuid,uuid,uuid)') IS NOT NULL
  AND to_regprocedure('public.perito_unassign_inspection(uuid,uuid)') IS NOT NULL,
  'The controlled assignment and unassignment RPCs exist'
);

SELECT ok(
  NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.perito_assign_inspection(uuid,uuid,uuid)'::regprocedure)
  AND NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.perito_unassign_inspection(uuid,uuid)'::regprocedure),
  'Public assignment wrappers use SECURITY INVOKER'
);

SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid='private.perito_assign_inspection(uuid,uuid,uuid)'::regprocedure)
  AND (SELECT prosecdef FROM pg_proc WHERE oid='private.perito_unassign_inspection(uuid,uuid)'::regprocedure),
  'Private assignment operations use SECURITY DEFINER'
);

SELECT ok(
  has_function_privilege('authenticated','public.perito_assign_inspection(uuid,uuid,uuid)','EXECUTE')
  AND has_function_privilege('authenticated','public.perito_unassign_inspection(uuid,uuid)','EXECUTE'),
  'Authenticated users can invoke guarded assignment RPCs'
);

SELECT ok(
  NOT has_function_privilege('anon','public.perito_assign_inspection(uuid,uuid,uuid)','EXECUTE')
  AND NOT has_function_privilege('anon','public.perito_unassign_inspection(uuid,uuid)','EXECUTE'),
  'Anonymous users cannot invoke assignment RPCs'
);

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a6800000-0000-4000-8000-000000000001','authenticated','authenticated','perito-assign-owner@example.test','{}'::jsonb,now(),now()),
 ('a6800000-0000-4000-8000-000000000002','authenticated','authenticated','perito-assign-editor@example.test','{}'::jsonb,now(),now()),
 ('a6800000-0000-4000-8000-000000000003','authenticated','authenticated','perito-assign-viewer@example.test','{}'::jsonb,now(),now()),
 ('a6800000-0000-4000-8000-000000000004','authenticated','authenticated','perito-assign-external@example.test','{}'::jsonb,now(),now()),
 ('a6800000-0000-4000-8000-000000000005','authenticated','authenticated','perito-assign-global-admin@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

UPDATE auth.users SET email_confirmed_at = now()
WHERE id = 'a6800000-0000-4000-8000-000000000005';

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES
 ('b6800000-0000-4000-8000-000000000001','a6800000-0000-4000-8000-000000000001','inspect','Perito assignment workspace');

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES
 ('b6800000-0000-4000-8000-000000000001','a6800000-0000-4000-8000-000000000002','editor'),
 ('b6800000-0000-4000-8000-000000000001','a6800000-0000-4000-8000-000000000003','viewer');

INSERT INTO public.fkt_global_admins (user_id,created_by,note)
VALUES (
 'a6800000-0000-4000-8000-000000000005',
 'a6800000-0000-4000-8000-000000000005',
 'fixture perito assignment tests'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a6800000-0000-4000-8000-000000000005',true);
SELECT set_config('request.jwt.claims','{"sub":"a6800000-0000-4000-8000-000000000005","role":"authenticated"}',true);
SELECT lives_ok(
 $test$SELECT public.fkt_global_admin_activate_perito(
  'b6800000-0000-4000-8000-000000000001',
  'activação de teste de atribuições'
 )$test$,
 'Global Admin can activate the test workspace'
);

SELECT set_config('request.jwt.claim.sub','a6800000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a6800000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT lives_ok(
 $test$SELECT public.perito_create_case(
  'b6800000-0000-4000-8000-000000000001',
  'ASSIGN-001',
  'Processo de teste de atribuição'
 )$test$,
 'Workspace owner can create a test case'
);

SELECT lives_ok(
 $test$SELECT public.perito_create_inspection(
  'b6800000-0000-4000-8000-000000000001',
  (SELECT id FROM public.perito_cases WHERE reference='ASSIGN-001'),
  now(),
  'Inspecção visual',
  NULL
 )$test$,
 'Workspace owner can create a test inspection'
);

SELECT lives_ok(
 $test$SELECT public.perito_assign_inspection(
  'b6800000-0000-4000-8000-000000000001',
  (SELECT id FROM public.perito_inspections
   WHERE case_id=(SELECT id FROM public.perito_cases WHERE reference='ASSIGN-001')),
  'a6800000-0000-4000-8000-000000000002'
 )$test$,
 'Workspace owner can assign an inspection to a workspace editor'
);

SELECT is(
 (SELECT lead_technician_id FROM public.perito_inspections
  WHERE case_id=(SELECT id FROM public.perito_cases WHERE reference='ASSIGN-001')),
 'a6800000-0000-4000-8000-000000000002'::uuid,
 'Assignment is persisted in the existing lead_technician_id field'
);

SELECT set_config('request.jwt.claim.sub','a6800000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a6800000-0000-4000-8000-000000000002","role":"authenticated"}',true);
SELECT lives_ok(
 $test$SELECT public.perito_assign_inspection(
  'b6800000-0000-4000-8000-000000000001',
  (SELECT id FROM public.perito_inspections
   WHERE case_id=(SELECT id FROM public.perito_cases WHERE reference='ASSIGN-001')),
  'a6800000-0000-4000-8000-000000000003'
 )$test$,
 'Workspace editor can assign an inspection to another workspace member'
);

SELECT set_config('request.jwt.claim.sub','a6800000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"a6800000-0000-4000-8000-000000000003","role":"authenticated"}',true);
SELECT throws_ok(
 $test$SELECT public.perito_unassign_inspection(
  'b6800000-0000-4000-8000-000000000001',
  (SELECT id FROM public.perito_inspections
   WHERE case_id=(SELECT id FROM public.perito_cases WHERE reference='ASSIGN-001'))
 )$test$,
 '42501', NULL,
 'Workspace viewer cannot assign or unassign inspections'
);

SELECT set_config('request.jwt.claim.sub','a6800000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a6800000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT lives_ok(
 $test$SELECT public.perito_assign_inspection(
  'b6800000-0000-4000-8000-000000000001',
  (SELECT id FROM public.perito_inspections
   WHERE case_id=(SELECT id FROM public.perito_cases WHERE reference='ASSIGN-001')),
  'a6800000-0000-4000-8000-000000000004'
 )$test$,
 'Workspace owner can assign an inspection to an existing non-member account'
);

SELECT lives_ok(
 $test$SELECT public.perito_unassign_inspection(
  'b6800000-0000-4000-8000-000000000001',
  (SELECT id FROM public.perito_inspections
   WHERE case_id=(SELECT id FROM public.perito_cases WHERE reference='ASSIGN-001'))
 )$test$,
 'Workspace owner can remove an inspection assignment'
);

SELECT is(
 (SELECT lead_technician_id FROM public.perito_inspections
  WHERE case_id=(SELECT id FROM public.perito_cases WHERE reference='ASSIGN-001')),
 NULL::uuid,
 'Unassignment clears the responsible technician'
);

SELECT * FROM finish();
ROLLBACK;

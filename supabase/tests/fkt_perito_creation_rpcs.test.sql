-- FKT Perito phase 5: controlled RPC contract and closed activation gate.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(13);

SELECT ok(
  to_regprocedure('public.perito_create_case(uuid,text,text,text,timestamptz,timestamptz)') IS NOT NULL
  AND to_regprocedure('public.perito_create_property(uuid,text,text,text,text,text)') IS NOT NULL
  AND to_regprocedure('public.perito_link_case_property(uuid,uuid,uuid,boolean)') IS NOT NULL,
  'The three controlled Perito creation RPCs exist'
);

SELECT ok(
  NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.perito_create_case(uuid,text,text,text,timestamptz,timestamptz)'::regprocedure)
  AND NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.perito_create_property(uuid,text,text,text,text,text)'::regprocedure)
  AND NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.perito_link_case_property(uuid,uuid,uuid,boolean)'::regprocedure),
  'Public RPC wrappers use SECURITY INVOKER'
);

SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid='private.perito_create_case(uuid,text,text,text,timestamptz,timestamptz)'::regprocedure)
  AND (SELECT prosecdef FROM pg_proc WHERE oid='private.perito_create_property(uuid,text,text,text,text,text)'::regprocedure)
  AND (SELECT prosecdef FROM pg_proc WHERE oid='private.perito_link_case_property(uuid,uuid,uuid,boolean)'::regprocedure),
  'Private operations use SECURITY DEFINER with explicit checks'
);

SELECT ok(
  has_function_privilege('authenticated','public.perito_create_case(uuid,text,text,text,timestamptz,timestamptz)','EXECUTE')
  AND has_function_privilege('authenticated','public.perito_create_property(uuid,text,text,text,text,text)','EXECUTE')
  AND has_function_privilege('authenticated','public.perito_link_case_property(uuid,uuid,uuid,boolean)','EXECUTE'),
  'Authenticated users can invoke the guarded public RPCs'
);

SELECT ok(
  NOT has_function_privilege('anon','public.perito_create_case(uuid,text,text,text,timestamptz,timestamptz)','EXECUTE')
  AND NOT has_function_privilege('anon','public.perito_create_property(uuid,text,text,text,text,text)','EXECUTE')
  AND NOT has_function_privilege('anon','public.perito_link_case_property(uuid,uuid,uuid,boolean)','EXECUTE'),
  'Anonymous users cannot invoke the public RPCs'
);

SELECT ok(
  NOT has_table_privilege('authenticated','public.perito_cases','INSERT')
  AND NOT has_table_privilege('authenticated','public.perito_properties','INSERT')
  AND NOT has_table_privilege('authenticated','public.perito_case_properties','INSERT'),
  'Authenticated users have no direct INSERT privileges on source tables'
);

SELECT ok(
  NOT has_function_privilege('anon','private.perito_create_case(uuid,text,text,text,timestamptz,timestamptz)','EXECUTE')
  AND NOT has_function_privilege('anon','private.perito_create_property(uuid,text,text,text,text,text)','EXECUTE')
  AND NOT has_function_privilege('anon','private.perito_link_case_property(uuid,uuid,uuid,boolean)','EXECUTE'),
  'Anonymous users cannot execute private operations'
);

SELECT ok(
  NOT has_function_privilege('authenticated','private.perito_assert_workspace_write(uuid)','EXECUTE'),
  'The internal workspace authorization helper is not directly executable by authenticated users'
);

SELECT ok(
  (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc
   WHERE oid='private.perito_create_case(uuid,text,text,text,timestamptz,timestamptz)'::regprocedure)
  AND (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc
   WHERE oid='private.perito_create_property(uuid,text,text,text,text,text)'::regprocedure)
  AND (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc
   WHERE oid='private.perito_link_case_property(uuid,uuid,uuid,boolean)'::regprocedure),
  'Private RPC search_path is fixed'
);

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a6500000-0000-4000-8000-000000000001','authenticated','authenticated','perito-rpc-owner@example.test','{}'::jsonb,now(),now()),
 ('a6500000-0000-4000-8000-000000000002','authenticated','authenticated','perito-rpc-outsider@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES
 ('b6500000-0000-4000-8000-000000000001','a6500000-0000-4000-8000-000000000001','inspect','Perito RPC workspace');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a6500000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a6500000-0000-4000-8000-000000000001","role":"authenticated"}',true);

SELECT throws_ok(
 $test$SELECT public.perito_create_case(
   'b6500000-0000-4000-8000-000000000001','RPC-001','Processo RPC'
 )$test$,
 '55000', NULL,
 'Even a workspace owner cannot create a case while Perito is inactive'
);

SELECT throws_ok(
 $test$SELECT public.perito_create_property(
   'b6500000-0000-4000-8000-000000000001','Rua de teste, 1'
 )$test$,
 '55000', NULL,
 'Property creation is blocked while Perito is inactive'
);

SELECT throws_ok(
 $test$SELECT public.perito_link_case_property(
   'b6500000-0000-4000-8000-000000000001',
   'c6500000-0000-4000-8000-000000000001',
   'd6500000-0000-4000-8000-000000000001',
   false
 )$test$,
 '55000', NULL,
 'Property linking is blocked while Perito is inactive'
);

SELECT set_config('request.jwt.claim.sub','a6500000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a6500000-0000-4000-8000-000000000002","role":"authenticated"}',true);

SELECT throws_ok(
 $test$SELECT public.perito_create_case(
   'b6500000-0000-4000-8000-000000000001','RPC-002','Processo não autorizado'
 )$test$,
 '42501', NULL,
 'A user outside the workspace cannot create a case'
);

SELECT * FROM finish();
ROLLBACK;

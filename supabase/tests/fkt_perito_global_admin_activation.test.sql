-- FKT Perito phase 6: Global Administrator-only module activation.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(11);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.workspace_modules'::regclass
      AND conname = 'workspace_modules_slug_check'
      AND pg_get_constraintdef(oid) LIKE '%perito%'
  ),
  'workspace_modules accepts the Perito slug'
);

SELECT ok(
  to_regprocedure('public.fkt_global_admin_activate_perito(uuid,text)') IS NOT NULL
  AND to_regprocedure('public.fkt_global_admin_perito_workspaces()') IS NOT NULL,
  'The Global Admin activation and workspace-list RPCs exist'
);

SELECT ok(
  NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.fkt_global_admin_activate_perito(uuid,text)'::regprocedure)
  AND (SELECT prosecdef FROM pg_proc WHERE oid='private.fkt_global_admin_activate_perito(uuid,text)'::regprocedure),
  'Public wrapper is SECURITY INVOKER and private operation is SECURITY DEFINER'
);

SELECT ok(
  NOT has_function_privilege('anon','public.fkt_global_admin_activate_perito(uuid,text)','EXECUTE')
  AND NOT has_function_privilege('anon','public.fkt_global_admin_perito_workspaces()','EXECUTE'),
  'Anonymous users cannot execute activation RPCs'
);

SELECT ok(
  has_function_privilege('authenticated','public.fkt_global_admin_activate_perito(uuid,text)','EXECUTE')
  AND has_function_privilege('authenticated','public.fkt_global_admin_perito_workspaces()','EXECUTE'),
  'Authenticated role can invoke guarded RPC wrappers'
);

SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid='public.fkt_global_admin_module_audit'::regclass)
  AND NOT has_table_privilege('authenticated','public.fkt_global_admin_module_audit','INSERT')
  AND NOT has_table_privilege('authenticated','public.fkt_global_admin_module_audit','UPDATE')
  AND NOT has_table_privilege('authenticated','public.fkt_global_admin_module_audit','DELETE'),
  'Activation audit has RLS and no direct write privileges'
);

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a6600000-0000-4000-8000-000000000001','authenticated','authenticated','perito-global-admin@example.test','{}'::jsonb,now(),now()),
 ('a6600000-0000-4000-8000-000000000002','authenticated','authenticated','perito-global-user@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

UPDATE auth.users SET email_confirmed_at = now() WHERE id = 'a6600000-0000-4000-8000-000000000001';

INSERT INTO public.fkt_global_admins (user_id,created_by,note)
VALUES ('a6600000-0000-4000-8000-000000000001','a6600000-0000-4000-8000-000000000001','fixture');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('b6600000-0000-4000-8000-000000000001','a6600000-0000-4000-8000-000000000002','inspect','Workspace para activação Perito');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a6600000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a6600000-0000-4000-8000-000000000002","role":"authenticated"}',true);

SELECT throws_ok(
 $test$SELECT public.fkt_global_admin_activate_perito('b6600000-0000-4000-8000-000000000001','tentativa')$test$,
 '42501', NULL,
 'A normal authenticated user cannot activate Perito'
);

SELECT set_config('request.jwt.claim.sub','a6600000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a6600000-0000-4000-8000-000000000001","role":"authenticated"}',true);

SELECT lives_ok(
 $test$SELECT public.fkt_global_admin_activate_perito('b6600000-0000-4000-8000-000000000001','activação de teste')$test$,
 'Global Admin can activate Perito'
);

SELECT is(
 (SELECT count(*)::integer FROM public.fkt_global_admin_perito_workspaces()
  WHERE workspace_id='b6600000-0000-4000-8000-000000000001'
    AND perito_active),
 1,
 'Activation creates exactly one active workspace module'
);

SELECT is(
 (SELECT count(*)::integer FROM public.fkt_global_admin_module_audit
  WHERE workspace_id='b6600000-0000-4000-8000-000000000001'
    AND actor_user_id='a6600000-0000-4000-8000-000000000001'
    AND action='activated'),
 1,
 'Activation is recorded with the Global Admin actor'
);

SELECT throws_ok(
 $test$SELECT public.fkt_global_admin_activate_perito('b6600000-0000-4000-8000-000000000001','duplicada')$test$,
 '23505', NULL,
 'Duplicate activation is rejected'
);

SELECT * FROM finish();
ROLLBACK;

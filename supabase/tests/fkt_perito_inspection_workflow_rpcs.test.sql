-- FKT Perito phase 7: inspection, area and observation RPC contracts.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(16);

SELECT ok(
  to_regprocedure('public.perito_create_inspection(uuid,uuid,timestamptz,text,text)') IS NOT NULL
  AND to_regprocedure('public.perito_create_inspection_area(uuid,uuid,text,text,text,uuid,integer)') IS NOT NULL
  AND to_regprocedure('public.perito_create_observation(uuid,uuid,text,text,uuid,text,text,timestamptz)') IS NOT NULL,
  'The three controlled inspection RPCs exist'
);

SELECT ok(
  NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.perito_create_inspection(uuid,uuid,timestamptz,text,text)'::regprocedure)
  AND NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.perito_create_inspection_area(uuid,uuid,text,text,text,uuid,integer)'::regprocedure)
  AND NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.perito_create_observation(uuid,uuid,text,text,uuid,text,text,timestamptz)'::regprocedure),
  'Public RPC wrappers use SECURITY INVOKER'
);

SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid='private.perito_create_inspection(uuid,uuid,timestamptz,text,text)'::regprocedure)
  AND (SELECT prosecdef FROM pg_proc WHERE oid='private.perito_create_inspection_area(uuid,uuid,text,text,text,uuid,integer)'::regprocedure)
  AND (SELECT prosecdef FROM pg_proc WHERE oid='private.perito_create_observation(uuid,uuid,text,text,uuid,text,text,timestamptz)'::regprocedure),
  'Private operations use SECURITY DEFINER'
);

SELECT ok(
  has_function_privilege('authenticated','public.perito_create_inspection(uuid,uuid,timestamptz,text,text)','EXECUTE')
  AND has_function_privilege('authenticated','public.perito_create_inspection_area(uuid,uuid,text,text,text,uuid,integer)','EXECUTE')
  AND has_function_privilege('authenticated','public.perito_create_observation(uuid,uuid,text,text,uuid,text,text,timestamptz)','EXECUTE'),
  'Authenticated role can invoke guarded public RPCs'
);

SELECT ok(
  NOT has_function_privilege('anon','public.perito_create_inspection(uuid,uuid,timestamptz,text,text)','EXECUTE')
  AND NOT has_function_privilege('anon','public.perito_create_inspection_area(uuid,uuid,text,text,text,uuid,integer)','EXECUTE')
  AND NOT has_function_privilege('anon','public.perito_create_observation(uuid,uuid,text,text,uuid,text,text,timestamptz)','EXECUTE'),
  'Anonymous users cannot invoke inspection RPCs'
);

SELECT ok(
  NOT has_table_privilege('authenticated','public.perito_inspections','INSERT')
  AND NOT has_table_privilege('authenticated','public.perito_inspection_areas','INSERT')
  AND NOT has_table_privilege('authenticated','public.perito_observations','INSERT'),
  'Authenticated users have no direct INSERT on inspection tables'
);

SELECT ok(
  (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc
   WHERE oid='private.perito_create_inspection(uuid,uuid,timestamptz,text,text)'::regprocedure)
  AND (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc
   WHERE oid='private.perito_create_inspection_area(uuid,uuid,text,text,text,uuid,integer)'::regprocedure)
  AND (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc
   WHERE oid='private.perito_create_observation(uuid,uuid,text,text,uuid,text,text,timestamptz)'::regprocedure),
  'Private RPC search_path is fixed'
);

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a6700000-0000-4000-8000-000000000001','authenticated','authenticated','perito-phase7-owner@example.test','{}'::jsonb,now(),now()),
 ('a6700000-0000-4000-8000-000000000002','authenticated','authenticated','perito-phase7-global-admin@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('b6700000-0000-4000-8000-000000000001','a6700000-0000-4000-8000-000000000001','inspect','Perito phase 7 workspace');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a6700000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a6700000-0000-4000-8000-000000000001","role":"authenticated"}',true);

SELECT throws_ok(
 $test$SELECT public.perito_create_inspection(
  'b6700000-0000-4000-8000-000000000001',
  'c6700000-0000-4000-8000-000000000001'
 )$test$,
 '55000', NULL,
 'Inspection creation is blocked while Perito is inactive'
);

SELECT throws_ok(
 $test$SELECT public.perito_create_inspection_area(
  'b6700000-0000-4000-8000-000000000001',
  'c6700000-0000-4000-8000-000000000001',
  'Sala'
 )$test$,
 '55000', NULL,
 'Area creation is blocked while Perito is inactive'
);

SELECT throws_ok(
 $test$SELECT public.perito_create_observation(
  'b6700000-0000-4000-8000-000000000001',
  'c6700000-0000-4000-8000-000000000001',
  'Humidade', 'Mancha visível na parede'
 )$test$,
 '55000', NULL,
 'Observation creation is blocked while Perito is inactive'
);

RESET ROLE;
UPDATE auth.users SET email_confirmed_at = now() WHERE id = 'a6700000-0000-4000-8000-000000000002';

INSERT INTO public.fkt_global_admins (user_id,created_by,note)
VALUES (
 'a6700000-0000-4000-8000-000000000002',
 'a6700000-0000-4000-8000-000000000002',
 'fixture phase 7'
);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a6700000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a6700000-0000-4000-8000-000000000002","role":"authenticated"}',true);
SELECT lives_ok(
 $test$SELECT public.fkt_global_admin_activate_perito(
  'b6700000-0000-4000-8000-000000000001',
  'activação de teste fase 7'
 )$test$,
 'Global Admin can activate the test workspace'
);

SELECT set_config('request.jwt.claim.sub','a6700000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a6700000-0000-4000-8000-000000000001","role":"authenticated"}',true);

SELECT lives_ok(
 $test$SELECT public.perito_create_case(
  'b6700000-0000-4000-8000-000000000001',
  'P7-001',
  'Processo de teste da vistoria'
 )$test$,
 'A workspace writer can create a case after activation'
);

SELECT lives_ok(
 $test$SELECT public.perito_create_inspection(
  'b6700000-0000-4000-8000-000000000001',
  (SELECT id FROM public.perito_cases WHERE reference='P7-001'),
  now(),
  'Inspecção visual',
  'Acesso limitado a uma divisão'
 )$test$,
 'A workspace writer can create an inspection for the case'
);

SELECT lives_ok(
 $test$SELECT public.perito_create_inspection_area(
  'b6700000-0000-4000-8000-000000000001',
  (SELECT id FROM public.perito_inspections
   WHERE case_id=(SELECT id FROM public.perito_cases WHERE reference='P7-001')),
  'Sala',
  'room'
 )$test$,
 'A workspace writer can create an area in the inspection'
);

SELECT lives_ok(
 $test$SELECT public.perito_create_observation(
  'b6700000-0000-4000-8000-000000000001',
  (SELECT id FROM public.perito_inspections
   WHERE case_id=(SELECT id FROM public.perito_cases WHERE reference='P7-001')),
  'Mancha de humidade',
  'Mancha visível na parede junto ao vão.',
  (SELECT id FROM public.perito_inspection_areas
   WHERE name='Sala'
     AND inspection_id=(SELECT id FROM public.perito_inspections
       WHERE case_id=(SELECT id FROM public.perito_cases WHERE reference='P7-001'))),
  'humidade',
  'moderate',
  now()
 )$test$,
 'A workspace writer can record an observation in the inspection area'
);

SELECT ok(
 (SELECT count(*)=1 FROM public.perito_observations o
  JOIN public.perito_inspections i
    ON i.id=o.inspection_id AND i.workspace_id=o.workspace_id
  JOIN public.perito_cases c
    ON c.id=i.case_id AND c.workspace_id=i.workspace_id
  WHERE c.reference='P7-001'
    AND o.created_by='a6700000-0000-4000-8000-000000000001'),
 'The observation is linked to the correct workspace and records server-side authorship'
);

SELECT * FROM finish();
ROLLBACK;

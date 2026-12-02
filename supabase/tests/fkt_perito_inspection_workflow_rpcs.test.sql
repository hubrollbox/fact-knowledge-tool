-- FKT Perito phase 7: inspection, area and observation RPC contracts.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(10);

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
VALUES ('a6700000-0000-4000-8000-000000000001','authenticated','authenticated','perito-phase7@example.test','{}'::jsonb,now(),now());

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

SELECT * FROM finish();
ROLLBACK;

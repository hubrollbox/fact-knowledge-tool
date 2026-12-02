-- FKT Perito phase 4: workspace-scoped API access and role isolation.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(15);

SELECT ok(
  (SELECT bool_and(relrowsecurity) FROM pg_class
   WHERE oid IN (
     'public.perito_cases'::regclass,
     'public.perito_properties'::regclass,
     'public.perito_case_properties'::regclass,
     'public.perito_inspections'::regclass,
     'public.perito_inspection_areas'::regclass,
     'public.perito_observations'::regclass,
     'public.perito_evidence'::regclass,
     'public.perito_measurements'::regclass,
     'public.perito_analysis_entries'::regclass,
     'public.perito_reports'::regclass,
     'public.perito_report_versions'::regclass
   )),
  'RLS remains enabled on all eleven Perito tables'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM unnest(ARRAY[
      'perito_cases','perito_properties','perito_case_properties','perito_inspections',
      'perito_inspection_areas','perito_observations','perito_evidence','perito_measurements',
      'perito_analysis_entries','perito_reports','perito_report_versions'
    ]) AS t(name)
    WHERE has_table_privilege('anon', format('public.%I', name), 'SELECT')
       OR has_table_privilege('anon', format('public.%I', name), 'INSERT')
       OR has_table_privilege('anon', format('public.%I', name), 'UPDATE')
       OR has_table_privilege('anon', format('public.%I', name), 'DELETE')
  ),
  'anon has no privileges on Perito tables'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM unnest(ARRAY[
      'perito_cases','perito_properties','perito_case_properties','perito_inspections',
      'perito_inspection_areas','perito_observations','perito_evidence','perito_measurements',
      'perito_analysis_entries','perito_reports','perito_report_versions'
    ]) AS t(name)
    WHERE NOT has_table_privilege('authenticated', format('public.%I', name), 'SELECT')
       OR NOT has_table_privilege('authenticated', format('public.%I', name), 'INSERT')
       OR NOT has_table_privilege('authenticated', format('public.%I', name), 'UPDATE')
       OR has_table_privilege('authenticated', format('public.%I', name), 'DELETE')
  ),
  'authenticated has SELECT/INSERT/UPDATE but no DELETE on all Perito tables'
);

SELECT is(
  (SELECT count(*)::integer FROM pg_policies
   WHERE schemaname='public'
     AND tablename IN (
       'perito_cases','perito_properties','perito_case_properties','perito_inspections',
       'perito_inspection_areas','perito_observations','perito_evidence','perito_measurements',
       'perito_analysis_entries','perito_reports','perito_report_versions'
     )
     AND policyname LIKE '%_workspace_%'),
  33,
  'Each Perito table has SELECT, INSERT and UPDATE workspace policies'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public'
      AND tablename LIKE 'perito_%'
      AND cmd='DELETE'
  ),
  'No Perito table exposes a DELETE policy'
);

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a6400000-0000-4000-8000-000000000001','authenticated','authenticated','perito-owner-a@example.test','{}'::jsonb,now(),now()),
 ('a6400000-0000-4000-8000-000000000002','authenticated','authenticated','perito-owner-b@example.test','{}'::jsonb,now(),now()),
 ('a6400000-0000-4000-8000-000000000003','authenticated','authenticated','perito-admin-a@example.test','{}'::jsonb,now(),now()),
 ('a6400000-0000-4000-8000-000000000004','authenticated','authenticated','perito-editor-a@example.test','{}'::jsonb,now(),now()),
 ('a6400000-0000-4000-8000-000000000005','authenticated','authenticated','perito-viewer-a@example.test','{}'::jsonb,now(),now());

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES
 ('b6400000-0000-4000-8000-000000000001','a6400000-0000-4000-8000-000000000001','inspect','Perito workspace A'),
 ('b6400000-0000-4000-8000-000000000002','a6400000-0000-4000-8000-000000000002','inspect','Perito workspace B');

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES
 ('b6400000-0000-4000-8000-000000000001','a6400000-0000-4000-8000-000000000003','admin'),
 ('b6400000-0000-4000-8000-000000000001','a6400000-0000-4000-8000-000000000004','editor'),
 ('b6400000-0000-4000-8000-000000000001','a6400000-0000-4000-8000-000000000005','viewer');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a6400000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $test$INSERT INTO public.perito_cases (workspace_id,reference,title)
 VALUES ('b6400000-0000-4000-8000-000000000001','A-001','Processo A')$test$,
 'Owner creates a case in own workspace'
);

RESET ROLE;
SELECT set_config('test.perito_case_a',
 (SELECT id::text FROM public.perito_cases WHERE reference='A-001'), true);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a6400000-0000-4000-8000-000000000002',true);
SELECT lives_ok(
 $test$INSERT INTO public.perito_cases (workspace_id,reference,title)
 VALUES ('b6400000-0000-4000-8000-000000000002','B-001','Processo B')$test$,
 'Owner B creates a case in own workspace'
);
SELECT is(
 (SELECT count(*)::integer FROM public.perito_cases WHERE reference='A-001'),
 0,
 'Owner B cannot read workspace A case'
);
SELECT throws_ok(
 $test$INSERT INTO public.perito_cases (workspace_id,reference,title)
 VALUES ('b6400000-0000-4000-8000-000000000001','B-002','Tentativa cruzada')$test$,
 '42501', NULL,
 'Owner B cannot insert into workspace A'
);

SELECT set_config('request.jwt.claim.sub','a6400000-0000-4000-8000-000000000003',true);
SELECT is(
 (SELECT count(*)::integer FROM public.perito_cases WHERE reference='A-001'),
 1,
 'Workspace admin can read case'
);

SELECT set_config('request.jwt.claim.sub','a6400000-0000-4000-8000-000000000004',true);
SELECT lives_ok(
 $test$INSERT INTO public.perito_cases (workspace_id,reference,title)
 VALUES ('b6400000-0000-4000-8000-000000000001','A-002','Processo do editor')$test$,
 'Editor can create a case'
);
UPDATE public.perito_cases SET title='Processo A revisto' WHERE reference='A-001';
SELECT is(
 (SELECT title FROM public.perito_cases WHERE reference='A-001'),
 'Processo A revisto',
 'Editor can update a case in own workspace'
);

SELECT set_config('request.jwt.claim.sub','a6400000-0000-4000-8000-000000000005',true);
SELECT is(
 (SELECT count(*)::integer FROM public.perito_cases WHERE reference='A-001'),
 1,
 'Viewer can read cases in own workspace'
);
WITH changed AS (
 UPDATE public.perito_cases SET title='Alteração indevida' WHERE reference='A-001'
 RETURNING id
)
SELECT is((SELECT count(*)::integer FROM changed),0,'Viewer cannot update cases');
SELECT throws_ok(
 $test$INSERT INTO public.perito_cases (workspace_id,reference,title)
 VALUES ('b6400000-0000-4000-8000-000000000001','A-003','Caso proibido')$test$,
 '42501', NULL,
 'Viewer cannot create cases'
);

SELECT * FROM finish();
ROLLBACK;

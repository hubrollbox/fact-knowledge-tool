-- FKT Perito phase 4: workspace-scoped read access and deny-by-default writes.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(15);

SELECT ok(
  (SELECT count(*) = 11 AND bool_and(relrowsecurity)
   FROM pg_class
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
  'RLS is enabled on all eleven Perito tables'
);

SELECT ok(NOT EXISTS (
  SELECT 1 FROM unnest(ARRAY[
    'perito_cases','perito_properties','perito_case_properties','perito_inspections',
    'perito_inspection_areas','perito_observations','perito_evidence','perito_measurements',
    'perito_analysis_entries','perito_reports','perito_report_versions'
  ]) AS t(name)
  WHERE has_table_privilege('anon', format('public.%I', name), 'SELECT')
     OR has_table_privilege('anon', format('public.%I', name), 'INSERT')
     OR has_table_privilege('anon', format('public.%I', name), 'UPDATE')
     OR has_table_privilege('anon', format('public.%I', name), 'DELETE')
), 'anon has no Perito table privileges');

SELECT ok(NOT EXISTS (
  SELECT 1 FROM unnest(ARRAY[
    'perito_cases','perito_properties','perito_case_properties','perito_inspections',
    'perito_inspection_areas','perito_observations','perito_evidence','perito_measurements',
    'perito_analysis_entries','perito_reports','perito_report_versions'
  ]) AS t(name)
  WHERE NOT has_table_privilege('authenticated', format('public.%I', name), 'SELECT')
     OR has_table_privilege('authenticated', format('public.%I', name), 'INSERT')
     OR has_table_privilege('authenticated', format('public.%I', name), 'UPDATE')
     OR has_table_privilege('authenticated', format('public.%I', name), 'DELETE')
), 'authenticated has SELECT only on all Perito tables');

SELECT is(
  (SELECT count(*)::integer FROM pg_policies
   WHERE schemaname='public'
     AND tablename IN (
       'perito_cases','perito_properties','perito_case_properties','perito_inspections',
       'perito_inspection_areas','perito_observations','perito_evidence','perito_measurements',
       'perito_analysis_entries','perito_reports','perito_report_versions'
     )
     AND policyname LIKE '%_workspace_select'),
  11,
  'Each Perito table has one workspace SELECT policy'
);

SELECT is(
  (SELECT count(*)::integer FROM pg_policies
   WHERE schemaname='public'
     AND tablename LIKE 'perito_%'
     AND cmd IN ('INSERT','UPDATE','DELETE')),
  0,
  'No Perito write or delete policies exist'
);

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a6400000-0000-4000-8000-000000000001','authenticated','authenticated','perito-owner-a@example.test','{}'::jsonb,now(),now()),
 ('a6400000-0000-4000-8000-000000000002','authenticated','authenticated','perito-owner-b@example.test','{}'::jsonb,now(),now()),
 ('a6400000-0000-4000-8000-000000000003','authenticated','authenticated','perito-viewer-extra-a@example.test','{}'::jsonb,now(),now()),
 ('a6400000-0000-4000-8000-000000000004','authenticated','authenticated','perito-editor-a@example.test','{}'::jsonb,now(),now()),
 ('a6400000-0000-4000-8000-000000000005','authenticated','authenticated','perito-viewer-a@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES
 ('b6400000-0000-4000-8000-000000000001','a6400000-0000-4000-8000-000000000001','inspect','Perito workspace A'),
 ('b6400000-0000-4000-8000-000000000002','a6400000-0000-4000-8000-000000000002','inspect','Perito workspace B');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active)
VALUES ('b6400000-0000-4000-8000-000000000001','perito',true),
('b6400000-0000-4000-8000-000000000002','perito',true);

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES
 ('b6400000-0000-4000-8000-000000000001','a6400000-0000-4000-8000-000000000003','viewer'),
 ('b6400000-0000-4000-8000-000000000001','a6400000-0000-4000-8000-000000000004','editor'),
 ('b6400000-0000-4000-8000-000000000001','a6400000-0000-4000-8000-000000000005','viewer');

-- Seed as the migration-test owner; API roles below are read-only.
INSERT INTO public.perito_cases (workspace_id,reference,title,created_by)
VALUES
 ('b6400000-0000-4000-8000-000000000001','A-001','Processo A','a6400000-0000-4000-8000-000000000001'),
 ('b6400000-0000-4000-8000-000000000002','B-001','Processo B','a6400000-0000-4000-8000-000000000002');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a6400000-0000-4000-8000-000000000001',true);
SELECT is((SELECT count(*)::integer FROM public.perito_cases WHERE reference='A-001'),1,
 'Owner reads own workspace case');

SELECT set_config('request.jwt.claim.sub','a6400000-0000-4000-8000-000000000002',true);
SELECT is((SELECT count(*)::integer FROM public.perito_cases WHERE reference='A-001'),0,
 'Owner B cannot read workspace A case');

SELECT set_config('request.jwt.claim.sub','a6400000-0000-4000-8000-000000000003',true);
SELECT is((SELECT count(*)::integer FROM public.perito_cases WHERE reference='A-001'),1,
 'Additional workspace viewer reads case');

SELECT set_config('request.jwt.claim.sub','a6400000-0000-4000-8000-000000000004',true);
SELECT is((SELECT count(*)::integer FROM public.perito_cases WHERE reference='A-001'),1,
 'Workspace editor reads case');

SELECT set_config('request.jwt.claim.sub','a6400000-0000-4000-8000-000000000005',true);
SELECT is((SELECT count(*)::integer FROM public.perito_cases WHERE reference='A-001'),1,
 'Workspace viewer reads case');

SELECT throws_ok(
 $test$INSERT INTO public.perito_cases (workspace_id,reference,title)
 VALUES ('b6400000-0000-4000-8000-000000000001','V-001','Tentativa viewer')$test$,
 '42501', NULL, 'Viewer cannot insert a Perito case'
);

SELECT throws_ok(
 $test$UPDATE public.perito_cases SET title='Alteração indevida' WHERE reference='A-001'$test$,
 '42501', NULL, 'Viewer cannot update a Perito case'
);

SELECT set_config('request.jwt.claim.sub','a6400000-0000-4000-8000-000000000003',true);
SELECT throws_ok(
 $test$INSERT INTO public.perito_cases (workspace_id,reference,title)
 VALUES ('b6400000-0000-4000-8000-000000000001','ADM-001','Tentativa admin')$test$,
 '42501', NULL, 'Viewer cannot bypass the closed write path'
);

SELECT set_config('request.jwt.claim.sub','a6400000-0000-4000-8000-000000000004',true);
SELECT throws_ok(
 $test$UPDATE public.perito_cases SET title='Alteração editor' WHERE reference='A-001'$test$,
 '42501', NULL, 'Editor cannot bypass the closed write path'
);

SELECT set_config('request.jwt.claim.sub','a6400000-0000-4000-8000-000000000001',true);
SELECT throws_ok(
 $test$UPDATE public.perito_cases SET created_by='a6400000-0000-4000-8000-000000000002' WHERE reference='A-001'$test$,
 '42501', NULL, 'Owner cannot spoof authorship through direct table update'
);

SELECT * FROM finish();
ROLLBACK;

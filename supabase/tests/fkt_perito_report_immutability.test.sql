-- Verify immutability guard for issued FKT Perito report versions.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES (
  '20261202-1500-4000-8000-000000000001',
  'authenticated','authenticated','perito-immutability@example.test','{}'::jsonb,now(),now()
);
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES (
  '20261202-1500-4000-8000-000000000002',
  '20261202-1500-4000-8000-000000000001',
  'obras','Perito immutability test'
);

INSERT INTO public.perito_cases (id,workspace_id,reference,title,created_by)
VALUES (
  '20261202-1500-4000-8000-000000000003',
  '20261202-1500-4000-8000-000000000002',
  'TEST-IMMUTABILITY','Processo de teste','20261202-1500-4000-8000-000000000001'
);

INSERT INTO public.perito_reports (id,workspace_id,case_id,title,created_by)
VALUES (
  '20261202-1500-4000-8000-000000000004',
  '20261202-1500-4000-8000-000000000002',
  '20261202-1500-4000-8000-000000000003',
  'Relatório de teste','20261202-1500-4000-8000-000000000001'
);

INSERT INTO public.perito_report_versions (
  id,workspace_id,report_id,version_number,status,content_snapshot,created_by
)
VALUES (
  '20261202-1500-4000-8000-000000000005',
  '20261202-1500-4000-8000-000000000002',
  '20261202-1500-4000-8000-000000000004',
  1,'draft','{"title":"Versão inicial"}'::jsonb,
  '20261202-1500-4000-8000-000000000001'
);

SELECT plan(8);

SELECT has_function(
  'public',
  'perito_guard_issued_report_version',
  ARRAY[]::text[],
  'issued report immutability trigger function exists'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_trigger
    WHERE tgrelid = 'public.perito_report_versions'::regclass
      AND tgname = 'perito_report_versions_immutable_issued'
      AND NOT tgisinternal
      AND (tgtype & 2) = 2
      AND (tgtype & 1) = 1
      AND (tgtype & 16) = 16
      AND (tgtype & 8) = 8
  ),
  'BEFORE ROW trigger covers both UPDATE and DELETE'
);

SELECT ok(
  (SELECT prosecdef = false
   FROM pg_proc
   WHERE oid = 'public.perito_guard_issued_report_version()'::regprocedure),
  'immutability trigger function does not run with definer privileges'
);

SELECT ok(
  NOT has_function_privilege('anon', 'public.perito_guard_issued_report_version()', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.perito_guard_issued_report_version()', 'EXECUTE'),
  'API roles cannot call the trigger function directly'
);

SELECT ok(
  (SELECT proconfig @> ARRAY['search_path=pg_catalog, public']
   FROM pg_proc
   WHERE oid = 'public.perito_guard_issued_report_version()'::regprocedure),
  'trigger function pins its search_path'
);

SELECT lives_ok(
  $$UPDATE public.perito_report_versions
    SET status='issued', issued_at=now(),
        issued_by='20261202-1500-4000-8000-000000000001'
    WHERE id='20261202-1500-4000-8000-000000000005'$$,
  'draft report version can be issued'
);

SELECT throws_ok(
  $$UPDATE public.perito_report_versions
    SET content_snapshot='{"title":"Alterado"}'::jsonb
    WHERE id='20261202-1500-4000-8000-000000000005'$$,
  '55000',
  'Issued Perito report versions are immutable',
  'issued report version cannot be updated'
);

SELECT throws_ok(
  $$DELETE FROM public.perito_report_versions
    WHERE id='20261202-1500-4000-8000-000000000005'$$,
  '55000',
  'Issued Perito report versions are immutable',
  'issued report version cannot be deleted'
);

SELECT * FROM finish();
ROLLBACK;

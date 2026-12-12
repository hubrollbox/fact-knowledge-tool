-- FKT Perito phase 13: report lifecycle behaviour and permissions.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(17);

SELECT ok(
  to_regprocedure('public.perito_create_report(uuid,uuid,text)') IS NOT NULL
  AND to_regprocedure('public.perito_create_report_draft_version(uuid,uuid,text)') IS NOT NULL
  AND to_regprocedure('public.perito_submit_report_for_review(uuid,uuid,uuid)') IS NOT NULL
  AND to_regprocedure('public.perito_issue_report_version(uuid,uuid,uuid)') IS NOT NULL,
  'All report lifecycle RPCs exist'
);
SELECT ok(
  NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.perito_create_report(uuid,uuid,text)'::regprocedure)
  AND NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.perito_create_report_draft_version(uuid,uuid,text)'::regprocedure)
  AND NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.perito_submit_report_for_review(uuid,uuid,uuid)'::regprocedure)
  AND NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.perito_issue_report_version(uuid,uuid,uuid)'::regprocedure),
  'Public wrappers use SECURITY INVOKER'
);
SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid='private.perito_create_report(uuid,uuid,text)'::regprocedure)
  AND (SELECT prosecdef FROM pg_proc WHERE oid='private.perito_create_report_draft_version(uuid,uuid,text)'::regprocedure)
  AND (SELECT prosecdef FROM pg_proc WHERE oid='private.perito_submit_report_for_review(uuid,uuid,uuid)'::regprocedure)
  AND (SELECT prosecdef FROM pg_proc WHERE oid='private.perito_issue_report_version(uuid,uuid,uuid)'::regprocedure),
  'Private operations use SECURITY DEFINER'
);
SELECT ok(
  has_function_privilege('authenticated','public.perito_create_report(uuid,uuid,text)','EXECUTE')
  AND has_function_privilege('authenticated','public.perito_create_report_draft_version(uuid,uuid,text)','EXECUTE')
  AND has_function_privilege('authenticated','public.perito_submit_report_for_review(uuid,uuid,uuid)','EXECUTE')
  AND has_function_privilege('authenticated','public.perito_issue_report_version(uuid,uuid,uuid)','EXECUTE'),
  'Authenticated role can invoke guarded wrappers'
);
SELECT ok(
  NOT has_function_privilege('anon','public.perito_create_report(uuid,uuid,text)','EXECUTE')
  AND NOT has_function_privilege('anon','public.perito_create_report_draft_version(uuid,uuid,text)','EXECUTE')
  AND NOT has_function_privilege('anon','public.perito_submit_report_for_review(uuid,uuid,uuid)','EXECUTE')
  AND NOT has_function_privilege('anon','public.perito_issue_report_version(uuid,uuid,uuid)','EXECUTE'),
  'Anonymous role cannot invoke report wrappers'
);
SELECT ok(
  NOT has_table_privilege('authenticated','public.perito_reports','INSERT')
  AND NOT has_table_privilege('authenticated','public.perito_reports','UPDATE')
  AND NOT has_table_privilege('authenticated','public.perito_report_versions','INSERT')
  AND NOT has_table_privilege('authenticated','public.perito_report_versions','UPDATE'),
  'Authenticated users cannot write directly to report tables'
);
SELECT ok(
  (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid='private.perito_create_report(uuid,uuid,text)'::regprocedure)
  AND (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid='private.perito_create_report_draft_version(uuid,uuid,text)'::regprocedure)
  AND (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid='private.perito_submit_report_for_review(uuid,uuid,uuid)'::regprocedure)
  AND (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid='private.perito_issue_report_version(uuid,uuid,uuid)'::regprocedure),
  'Private RPC search_path is empty'
);

INSERT INTO auth.users(id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a6700000-0000-4000-8000-000000000001','authenticated','authenticated','perito-report-admin@example.test','{}'::jsonb,now(),now()),
 ('a6700000-0000-4000-8000-000000000003','authenticated','authenticated','perito-report-owner@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');
UPDATE auth.users SET email_confirmed_at = now() WHERE id = 'a6700000-0000-4000-8000-000000000001';

INSERT INTO public.fkt_global_admins(user_id,created_by,note)
VALUES('a6700000-0000-4000-8000-000000000001','a6700000-0000-4000-8000-000000000001','report lifecycle test');
INSERT INTO public.workspaces(id,user_id,modulo,name)
VALUES('b6700000-0000-4000-8000-000000000001','a6700000-0000-4000-8000-000000000003','inspect','Perito report lifecycle test');

CREATE TEMP TABLE perito_report_test_ids (report_id uuid, version_id uuid);
GRANT SELECT, INSERT, UPDATE ON perito_report_test_ids TO authenticated;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a6700000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a6700000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT lives_ok(
 $$SELECT public.fkt_global_admin_activate_perito('b6700000-0000-4000-8000-000000000001','fixture')$$,
 'Global Admin activates Perito for test workspace'
);
-- The Global Admin is not the workspace Owner. Operational Perito work uses
-- the separate subscriber session.
SELECT set_config('request.jwt.claim.sub','a6700000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"a6700000-0000-4000-8000-000000000003","role":"authenticated"}',true);
SELECT lives_ok(
 $$SELECT public.perito_create_case(
   'b6700000-0000-4000-8000-000000000001','REPORT-001','Processo para relatório'
 )$$,
 'Test case fixture is visible to workspace owner'
);
INSERT INTO perito_report_test_ids(report_id)
SELECT public.perito_create_report(
 'b6700000-0000-4000-8000-000000000001',
 (SELECT id FROM public.perito_cases WHERE reference='REPORT-001' AND workspace_id='b6700000-0000-4000-8000-000000000001'),
 'Relatório técnico'
);
SELECT is(
 (SELECT report_id FROM perito_report_test_ids),
 (SELECT id FROM public.perito_reports WHERE title='Relatório técnico' AND workspace_id='b6700000-0000-4000-8000-000000000001'),
 'Report is created inside the authorised workspace'
);

UPDATE perito_report_test_ids
SET version_id = public.perito_create_report_draft_version(
 'b6700000-0000-4000-8000-000000000001',
 (SELECT report_id FROM perito_report_test_ids),
 '1'
);
SELECT is(
 (SELECT version_id FROM perito_report_test_ids),
 (SELECT id FROM public.perito_report_versions WHERE report_id=(SELECT report_id FROM perito_report_test_ids) AND version_number=1),
 'Server creates first snapshot version'
);

SELECT lives_ok(
 $$SELECT public.perito_submit_report_for_review(
  'b6700000-0000-4000-8000-000000000001',
  (SELECT id FROM public.perito_reports WHERE title='Relatório técnico' AND workspace_id='b6700000-0000-4000-8000-000000000001'),
  (SELECT id FROM public.perito_report_versions WHERE version_number=1 AND report_id=(SELECT id FROM public.perito_reports WHERE title='Relatório técnico' AND workspace_id='b6700000-0000-4000-8000-000000000001'))
 )$$,
 'Draft report can be submitted for review'
);
SELECT throws_ok(
 $test$SELECT public.perito_create_report_draft_version(
  'b6700000-0000-4000-8000-000000000001',
  (SELECT id FROM public.perito_reports WHERE title='Relatório técnico' AND workspace_id='b6700000-0000-4000-8000-000000000001'),
  '1'
 )$test$,
 '55000','Não é possível criar uma nova versão enquanto o relatório está em revisão',
 'A report under review cannot be silently replaced by a new draft'
);
SELECT lives_ok(
 $$SELECT public.perito_issue_report_version(
  'b6700000-0000-4000-8000-000000000001',
  (SELECT id FROM public.perito_reports WHERE title='Relatório técnico' AND workspace_id='b6700000-0000-4000-8000-000000000001'),
  (SELECT id FROM public.perito_report_versions WHERE version_number=1 AND report_id=(SELECT id FROM public.perito_reports WHERE title='Relatório técnico' AND workspace_id='b6700000-0000-4000-8000-000000000001'))
 )$$,
 'Reviewed draft can be issued'
);
SELECT is(
 (SELECT status FROM public.perito_report_versions WHERE version_number=1 AND report_id=(SELECT id FROM public.perito_reports WHERE title='Relatório técnico' AND workspace_id='b6700000-0000-4000-8000-000000000001')),
 'issued',
 'Issued version is marked issued'
);
SELECT is(
 (SELECT status FROM public.perito_reports WHERE title='Relatório técnico' AND workspace_id='b6700000-0000-4000-8000-000000000001'),
 'issued',
 'Report status follows issued version'
);
RESET ROLE;
SELECT throws_ok(
 $$UPDATE public.perito_report_versions SET content_snapshot='{"alterado":true}'::jsonb
   WHERE version_number=1 AND report_id=(SELECT id FROM public.perito_reports WHERE title='Relatório técnico' AND workspace_id='b6700000-0000-4000-8000-000000000001')$$,
 '55000','Issued Perito report versions are immutable',
 'Issued snapshot cannot be edited'
);
SELECT * FROM finish();
ROLLBACK;

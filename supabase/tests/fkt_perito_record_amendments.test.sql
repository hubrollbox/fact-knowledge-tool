-- FKT Perito: append-only corrections and addenda.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(20);

SELECT ok(
  to_regclass('public.perito_record_amendments') IS NOT NULL
  AND (SELECT relrowsecurity FROM pg_class WHERE oid='public.perito_record_amendments'::regclass),
  'Amendment table exists with RLS enabled'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.perito_record_amendments'::regclass AND conname='perito_record_amendments_single_target')
  AND EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.perito_record_amendments'::regclass AND contype='f'),
  'Amendments require one typed target and foreign-key integrity'
);
SELECT ok(
  to_regprocedure('public.perito_create_record_amendment(uuid,text,uuid,text,text,text)') IS NOT NULL,
  'Public amendment RPC exists'
);
SELECT ok(
  NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.perito_create_record_amendment(uuid,text,uuid,text,text,text)'::regprocedure)
  AND (SELECT prosecdef FROM pg_proc WHERE oid='private.perito_create_record_amendment(uuid,text,uuid,text,text,text)'::regprocedure),
  'Public wrapper is SECURITY INVOKER and private operation is SECURITY DEFINER'
);
SELECT ok(
  has_function_privilege('authenticated','public.perito_create_record_amendment(uuid,text,uuid,text,text,text)','EXECUTE')
  AND NOT has_function_privilege('anon','public.perito_create_record_amendment(uuid,text,uuid,text,text,text)','EXECUTE'),
  'Only authenticated users can invoke the amendment RPC'
);
SELECT ok(
  NOT has_table_privilege('authenticated','public.perito_record_amendments','INSERT')
  AND NOT has_table_privilege('authenticated','public.perito_record_amendments','UPDATE')
  AND NOT has_table_privilege('authenticated','public.perito_record_amendments','DELETE'),
  'Authenticated users cannot write directly to amendment records'
);
SELECT ok(
  (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid='private.perito_create_record_amendment(uuid,text,uuid,text,text,text)'::regprocedure),
  'Private amendment RPC fixes search_path'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.perito_record_amendments'::regclass AND tgname='perito_record_amendments_immutable' AND NOT tgisinternal),
  'Amendment rows have an immutable update/delete trigger'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.perito_measurements'::regclass AND conname='perito_measurements_id_workspace_unique')
  AND EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.perito_analysis_entries'::regclass AND conname='perito_analysis_entries_id_workspace_unique'),
  'Typed target tables expose composite workspace keys'
);
SELECT ok(
  has_function_privilege('authenticated','private.perito_create_record_amendment(uuid,text,uuid,text,text,text)','EXECUTE')
  AND (SELECT prosecdef FROM pg_proc WHERE oid='private.perito_assert_workspace_write(uuid)'::regprocedure),
  'The operation relies on the shared server-side workspace authorization helper'
);

INSERT INTO auth.users(id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a6900000-0000-4000-8000-000000000001','authenticated','authenticated','perito-amendments-admin@example.test','{}'::jsonb,now(),now()),
 ('a6900000-0000-4000-8000-000000000002','authenticated','authenticated','perito-amendments-owner@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');
UPDATE auth.users SET email_confirmed_at = now() WHERE id = 'a6900000-0000-4000-8000-000000000001';

INSERT INTO public.fkt_global_admins(user_id,created_by,note)
VALUES ('a6900000-0000-4000-8000-000000000001','a6900000-0000-4000-8000-000000000001','Perito amendments test');
INSERT INTO public.workspaces(id,user_id,modulo,name)
VALUES ('b6900000-0000-4000-8000-000000000001','a6900000-0000-4000-8000-000000000002','inspect','Perito amendments test');

CREATE TEMP TABLE perito_amendment_test_ids (
  case_id uuid, inspection_id uuid, observation_id uuid,
  measurement_id uuid, analysis_id uuid, report_id uuid, version_id uuid
);
GRANT SELECT, INSERT, UPDATE ON perito_amendment_test_ids TO authenticated;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a6900000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a6900000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT lives_ok(
 $$SELECT public.fkt_global_admin_activate_perito('b6900000-0000-4000-8000-000000000001','fixture')$$,
 'Global Admin activates Perito for test workspace'
);
-- The Global Admin is not the workspace Owner. Operational Perito work uses
-- the separate subscriber session.
SELECT set_config('request.jwt.claim.sub','a6900000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a6900000-0000-4000-8000-000000000002","role":"authenticated"}',true);
INSERT INTO perito_amendment_test_ids(case_id)
SELECT public.perito_create_case('b6900000-0000-4000-8000-000000000001','AMEND-001','Processo de teste de rectificações');
UPDATE perito_amendment_test_ids
SET inspection_id=public.perito_create_inspection('b6900000-0000-4000-8000-000000000001',case_id,NULL,'Inspecção visual',NULL);
UPDATE perito_amendment_test_ids
SET observation_id=public.perito_create_observation('b6900000-0000-4000-8000-000000000001',inspection_id,'Fissura observada','Fissura vertical na parede norte.');
UPDATE perito_amendment_test_ids
SET measurement_id=public.perito_create_measurement('b6900000-0000-4000-8000-000000000001',observation_id,'Largura',2.5,'mm','Paquímetro','Instrumento A',now());
UPDATE perito_amendment_test_ids
SET analysis_id=public.perito_create_analysis_entry('b6900000-0000-4000-8000-000000000001',observation_id,'hypothesis','A fissura poderá estar relacionada com movimentação diferencial.');

SELECT lives_ok(
 $$SELECT public.perito_create_record_amendment('b6900000-0000-4000-8000-000000000001','observation',(SELECT observation_id FROM perito_amendment_test_ids),'correction','Erro na localização descrita','A fissura encontra-se na parede nascente, não na parede norte.')$$,
 'Observation correction is recorded without overwriting the original'
);
SELECT lives_ok(
 $$SELECT public.perito_create_record_amendment('b6900000-0000-4000-8000-000000000001','observation',(SELECT observation_id FROM perito_amendment_test_ids),'addendum','Informação recolhida posteriormente','Na visita seguinte foi observada evolução do comprimento da fissura.')$$,
 'Observation addendum is recorded separately'
);
SELECT lives_ok(
 $$SELECT public.perito_create_record_amendment('b6900000-0000-4000-8000-000000000001','measurement',(SELECT measurement_id FROM perito_amendment_test_ids),'correction','Leitura inicial transcrita incorrectamente','O valor correcto da largura é 2,0 mm.')$$,
 'Measurement correction is recorded separately'
);
SELECT lives_ok(
 $$SELECT public.perito_create_record_amendment('b6900000-0000-4000-8000-000000000001','measurement',(SELECT measurement_id FROM perito_amendment_test_ids),'addendum','Contexto adicional da medição','A medição foi repetida no mesmo ponto após estabilização do equipamento.')$$,
 'Measurement addendum is recorded separately'
);
SELECT lives_ok(
 $$SELECT public.perito_create_record_amendment('b6900000-0000-4000-8000-000000000001','analysis',(SELECT analysis_id FROM perito_amendment_test_ids),'correction','Revisão da hipótese inicial','A hipótese anterior fica corrigida: a evidência disponível não sustenta movimentação diferencial.')$$,
 'Analysis correction is recorded separately'
);
SELECT lives_ok(
 $$SELECT public.perito_create_record_amendment('b6900000-0000-4000-8000-000000000001','analysis',(SELECT analysis_id FROM perito_amendment_test_ids),'addendum','Novo fundamento','Foi consultado o registo fotográfico da vistoria anterior.')$$,
 'Analysis addendum is recorded separately'
);
SELECT is(
 (SELECT count(*)::integer FROM public.perito_record_amendments WHERE workspace_id='b6900000-0000-4000-8000-000000000001'),
 6,
 'All six correction/addendum records are preserved'
);
UPDATE perito_amendment_test_ids
SET report_id=public.perito_create_report('b6900000-0000-4000-8000-000000000001',case_id,'Relatório com alterações');
UPDATE perito_amendment_test_ids
SET version_id=public.perito_create_report_draft_version('b6900000-0000-4000-8000-000000000001',report_id,'1');
SELECT is(
 jsonb_array_length((SELECT content_snapshot #> '{inspections,0,observations,0,amendments}' FROM public.perito_report_versions WHERE id=(SELECT version_id FROM perito_amendment_test_ids))),
 6,
 'Report snapshot includes all append-only amendments'
);
RESET ROLE;
SELECT throws_ok(
 $$UPDATE public.perito_record_amendments SET content='conteúdo alterado' WHERE workspace_id='b6900000-0000-4000-8000-000000000001'$$,
 '55000','Registos de rectificação e adenda são imutáveis',
 'An amendment cannot be edited or deleted after creation'
);
SELECT * FROM finish();
ROLLBACK;

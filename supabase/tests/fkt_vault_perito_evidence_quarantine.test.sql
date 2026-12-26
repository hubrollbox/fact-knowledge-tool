CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(11);
SELECT ok(to_regprocedure('public.fkt_vault_can_upload_perito_evidence(uuid,uuid)') IS NOT NULL,
 'Perito upload authorization preflight exists');
SELECT ok(has_function_privilege('authenticated','public.fkt_vault_can_upload_perito_evidence(uuid,uuid)','EXECUTE') AND NOT has_function_privilege('anon','public.fkt_vault_can_upload_perito_evidence(uuid,uuid)','EXECUTE'),
 'Only authenticated users can invoke Perito upload authorization preflight');
SELECT ok(to_regclass('private.fkt_perito_evidence_uploads') IS NOT NULL,'Private Perito quarantine context exists');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='private.fkt_perito_evidence_uploads'::regclass),'Perito quarantine context has RLS enabled');
SELECT ok(NOT has_table_privilege('authenticated','private.fkt_perito_evidence_uploads','SELECT')
  AND NOT has_table_privilege('service_role','private.fkt_perito_evidence_uploads','SELECT'),'Browser and service roles cannot read private upload context');
SELECT ok(to_regprocedure('public.fkt_vault_register_perito_evidence_quarantine_upload(uuid,uuid,uuid,uuid,uuid,text,text,text,bigint,text,text,timestamptz)') IS NOT NULL,'Perito quarantine registration RPC exists');
SELECT ok(has_function_privilege('service_role','public.fkt_vault_register_perito_evidence_quarantine_upload(uuid,uuid,uuid,uuid,uuid,text,text,text,bigint,text,text,timestamptz)','EXECUTE')
  AND NOT has_function_privilege('authenticated','public.fkt_vault_register_perito_evidence_quarantine_upload(uuid,uuid,uuid,uuid,uuid,text,text,text,bigint,text,text,timestamptz)','EXECUTE'),'Only service role can register Perito quarantine uploads');
SELECT ok(to_regprocedure('public.fkt_vault_finish_perito_evidence_scan(uuid,uuid,text,text,text,text,text,text,text)') IS NOT NULL,'Perito scan finalization RPC exists');
SELECT ok(has_function_privilege('service_role','public.fkt_vault_finish_perito_evidence_scan(uuid,uuid,text,text,text,text,text,text,text)','EXECUTE')
  AND NOT has_function_privilege('authenticated','public.fkt_vault_finish_perito_evidence_scan(uuid,uuid,text,text,text,text,text,text,text)','EXECUTE'),'Only service role can finalize Perito scans');
SELECT ok(position('fkt-vault-quarantine' IN pg_get_functiondef('public.fkt_vault_register_perito_evidence_quarantine_upload(uuid,uuid,uuid,uuid,uuid,text,text,text,bigint,text,text,timestamptz)'::regprocedure))>0
  AND position('fkt-perito-evidence' IN pg_get_functiondef('public.fkt_vault_finish_perito_evidence_scan(uuid,uuid,text,text,text,text,text,text,text)'::regprocedure))>0,
  'Registration verifies quarantine and finalization promotes only into Perito evidence bucket');
SELECT ok(position('perito_user_can_read_observation' IN pg_get_functiondef(
  'public.fkt_vault_register_perito_evidence_quarantine_upload(uuid,uuid,uuid,uuid,uuid,text,text,text,bigint,text,text,timestamptz)'::regprocedure))>0
  AND position('perito_user_can_read_observation' IN pg_get_functiondef(
  'public.fkt_vault_finish_perito_evidence_scan(uuid,uuid,text,text,text,text,text,text,text)'::regprocedure))>0,
  'Assigned lead technicians can use the same quarantined evidence lifecycle as workspace writers');
SELECT * FROM finish();
ROLLBACK;

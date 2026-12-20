-- Inspect evidence uploads must be quarantined and scanned before metadata becomes readable.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(10);

SELECT ok(
  to_regclass('private.fkt_inspect_evidence_uploads') IS NOT NULL,
  'Private Inspect quarantine context exists'
);
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid='private.fkt_inspect_evidence_uploads'::regclass),
  'Private Inspect quarantine context has RLS enabled'
);
SELECT ok(
  NOT has_table_privilege('authenticated','private.fkt_inspect_evidence_uploads','SELECT')
  AND NOT has_table_privilege('service_role','private.fkt_inspect_evidence_uploads','SELECT'),
  'Browser and service roles cannot read quarantine context directly'
);
SELECT ok(
  to_regprocedure('public.fkt_vault_register_inspect_evidence_quarantine_upload(uuid,uuid,uuid,text,uuid,text,text,text,bigint,text)') IS NOT NULL,
  'Server-side quarantine registration RPC exists'
);
SELECT ok(
  has_function_privilege('service_role','public.fkt_vault_register_inspect_evidence_quarantine_upload(uuid,uuid,uuid,text,uuid,text,text,text,bigint,text)','EXECUTE')
  AND NOT has_function_privilege('authenticated','public.fkt_vault_register_inspect_evidence_quarantine_upload(uuid,uuid,uuid,text,uuid,text,text,text,bigint,text)','EXECUTE'),
  'Only service role can register Inspect quarantine uploads'
);
SELECT ok(
  to_regprocedure('public.fkt_vault_finish_inspect_evidence_scan(uuid,uuid,text,text,text,text,text,text,text)') IS NOT NULL,
  'Atomic Inspect scan finalization RPC exists'
);
SELECT ok(
  has_function_privilege('service_role','public.fkt_vault_finish_inspect_evidence_scan(uuid,uuid,text,text,text,text,text,text,text)','EXECUTE')
  AND NOT has_function_privilege('authenticated','public.fkt_vault_finish_inspect_evidence_scan(uuid,uuid,text,text,text,text,text,text,text)','EXECUTE'),
  'Only service role can finalize Inspect scans'
);
SELECT ok(
  position('fkt-vault-quarantine' IN pg_get_functiondef('public.fkt_vault_register_inspect_evidence_quarantine_upload(uuid,uuid,uuid,text,uuid,text,text,text,bigint,text)'::regprocedure)) > 0
  AND position('workspace_module_is_active' IN pg_get_functiondef('public.fkt_vault_register_inspect_evidence_quarantine_upload(uuid,uuid,uuid,text,uuid,text,text,text,bigint,text)'::regprocedure)) > 0,
  'Registration verifies quarantine object and active Inspect entitlement'
);
SELECT ok(
  position('inspect-evidencias' IN pg_get_functiondef('public.fkt_vault_finish_inspect_evidence_scan(uuid,uuid,text,text,text,text,text,text,text)'::regprocedure)) > 0
  AND position('security_status=''scanning''' IN pg_get_functiondef('public.fkt_vault_finish_inspect_evidence_scan(uuid,uuid,text,text,text,text,text,text,text)'::regprocedure)) > 0,
  'Finalization requires a promoted object and a scanning version'
);
SELECT ok(
  position('scanWithAntimalware' IN pg_read_file('supabase/functions/upload-inspect-record-evidence/index.ts')) > 0
  AND position('fkt_vault_finish_inspect_evidence_scan' IN pg_read_file('supabase/functions/upload-inspect-record-evidence/index.ts')) > 0,
  'Inspect Edge Function invokes the shared scanner and atomic finalization'
);

SELECT * FROM finish();
ROLLBACK;

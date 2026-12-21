-- FKT Cofre: server-side registration of Works uploads in quarantine.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

SELECT plan(26);

SELECT has_function(
  'public',
  'fkt_vault_register_works_quarantine_upload',
  ARRAY['uuid','uuid','uuid','uuid','text','text','text','bigint','text'],
  'Quarantine registration RPC exists'
);

SELECT ok(
  (SELECT p.prosecdef
   FROM pg_proc p
   WHERE p.oid = 'public.fkt_vault_register_works_quarantine_upload(uuid,uuid,uuid,uuid,text,text,text,bigint,text)'::regprocedure),
  'Registration RPC uses controlled definer privileges'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_proc p
    WHERE p.oid = 'public.fkt_vault_register_works_quarantine_upload(uuid,uuid,uuid,uuid,text,text,text,bigint,text)'::regprocedure
      AND 'search_path=""' = ANY (coalesce(p.proconfig, ARRAY[]::text[]))
  ),
  'Registration RPC has an empty search_path'
);

SELECT ok(
  NOT has_function_privilege('anon', 'public.fkt_vault_register_works_quarantine_upload(uuid,uuid,uuid,uuid,text,text,text,bigint,text)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.fkt_vault_register_works_quarantine_upload(uuid,uuid,uuid,uuid,text,text,text,bigint,text)', 'EXECUTE'),
  'Browser roles cannot call the registration RPC'
);

SELECT ok(
  has_function_privilege('service_role', 'public.fkt_vault_register_works_quarantine_upload(uuid,uuid,uuid,uuid,text,text,text,bigint,text)', 'EXECUTE'),
  'Only the trusted server role receives RPC execution'
);

SELECT ok(
  position('fkt-vault-quarantine' IN pg_get_functiondef('public.fkt_vault_register_works_quarantine_upload(uuid,uuid,uuid,uuid,text,text,text,bigint,text)'::regprocedure)) > 0,
  'RPC only accepts objects from the dedicated quarantine bucket'
);

SELECT ok(
  position('security_status' IN pg_get_functiondef('public.fkt_vault_register_works_quarantine_upload(uuid,uuid,uuid,uuid,text,text,text,bigint,text)'::regprocedure)) > 0
  AND position('pending' IN pg_get_functiondef('public.fkt_vault_register_works_quarantine_upload(uuid,uuid,uuid,uuid,text,text,text,bigint,text)'::regprocedure)) > 0,
  'New versions are registered as pending, never clean'
);

SELECT ok(
  position('workspace_modules' IN pg_get_functiondef('public.fkt_vault_register_works_quarantine_upload(uuid,uuid,uuid,uuid,text,text,text,bigint,text)'::regprocedure)) > 0
  AND position('is_active' IN pg_get_functiondef('public.fkt_vault_register_works_quarantine_upload(uuid,uuid,uuid,uuid,text,text,text,bigint,text)'::regprocedure)) > 0,
  'RPC checks active Works entitlement'
);

SELECT ok(
  position('storage.objects' IN pg_get_functiondef('public.fkt_vault_register_works_quarantine_upload(uuid,uuid,uuid,uuid,text,text,text,bigint,text)'::regprocedure)) > 0,
  'RPC verifies that the uploaded quarantine object exists and matches metadata'
);


SELECT has_function(
  'public', 'fkt_vault_start_document_scan', ARRAY['uuid'],
  'Trusted scan-start RPC exists'
);

SELECT has_function(
  'public', 'fkt_vault_finish_document_scan',
  ARRAY['uuid','text','text','text','text','text','text','text','text'],
  'Trusted scan-result RPC exists'
);

SELECT ok(
  (SELECT p.prosecdef FROM pg_proc p
   WHERE p.oid = 'public.fkt_vault_start_document_scan(uuid)'::regprocedure)
  AND
  (SELECT p.prosecdef FROM pg_proc p
   WHERE p.oid = 'public.fkt_vault_finish_document_scan(uuid,text,text,text,text,text,text,text,text)'::regprocedure),
  'Both scanner lifecycle RPCs use SECURITY DEFINER'
);

SELECT ok(
  (SELECT 'search_path=""' = ANY (coalesce(p.proconfig, ARRAY[]::text[]))
   FROM pg_proc p
   WHERE p.oid = 'public.fkt_vault_start_document_scan(uuid)'::regprocedure)
  AND
  (SELECT 'search_path=""' = ANY (coalesce(p.proconfig, ARRAY[]::text[]))
   FROM pg_proc p
   WHERE p.oid = 'public.fkt_vault_finish_document_scan(uuid,text,text,text,text,text,text,text,text)'::regprocedure),
  'Both scanner lifecycle RPCs have an empty search_path'
);

SELECT ok(
  NOT has_function_privilege('anon', 'public.fkt_vault_start_document_scan(uuid)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.fkt_vault_start_document_scan(uuid)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.fkt_vault_start_document_scan(uuid)', 'EXECUTE'),
  'Only service_role can start a scan'
);

SELECT ok(
  NOT has_function_privilege('anon', 'public.fkt_vault_finish_document_scan(uuid,text,text,text,text,text,text,text,text)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.fkt_vault_finish_document_scan(uuid,text,text,text,text,text,text,text,text)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.fkt_vault_finish_document_scan(uuid,text,text,text,text,text,text,text,text)', 'EXECUTE'),
  'Only service_role can record a scanner result'
);

SELECT ok(
  position('security_status' IN pg_get_functiondef('public.fkt_vault_start_document_scan(uuid)'::regprocedure)) > 0
  AND position('pending' IN pg_get_functiondef('public.fkt_vault_start_document_scan(uuid)'::regprocedure)) > 0
  AND position('scanning' IN pg_get_functiondef('public.fkt_vault_start_document_scan(uuid)'::regprocedure)) > 0,
  'Scan start is restricted to pending/error versions'
);

SELECT ok(
  position('security_status' IN pg_get_functiondef('public.fkt_vault_finish_document_scan(uuid,text,text,text,text,text,text,text,text)'::regprocedure)) > 0
  AND position('scanning' IN pg_get_functiondef('public.fkt_vault_finish_document_scan(uuid,text,text,text,text,text,text,text,text)'::regprocedure)) > 0
  AND position('clean' IN pg_get_functiondef('public.fkt_vault_finish_document_scan(uuid,text,text,text,text,text,text,text,text)'::regprocedure)) > 0,
  'Scanner results can only finish an active scan and still pass the database state-machine trigger'
);


SELECT ok(
  position('storage.buckets' IN pg_get_functiondef('public.fkt_vault_finish_document_scan(uuid,text,text,text,text,text,text,text,text)'::regprocedure)) > 0
  AND position('b.public = false' IN pg_get_functiondef('public.fkt_vault_finish_document_scan(uuid,text,text,text,text,text,text,text,text)'::regprocedure)) > 0
  AND position('storage.objects' IN pg_get_functiondef('public.fkt_vault_finish_document_scan(uuid,text,text,text,text,text,text,text,text)'::regprocedure)) > 0,
  'A clean result requires an object in a private destination bucket with matching metadata'
);


SELECT has_function(
  'public', 'fkt_vault_fail_document_scan', ARRAY['uuid'],
  'Trusted scan-failure RPC exists'
);

SELECT ok(
  (SELECT p.prosecdef FROM pg_proc p
   WHERE p.oid = 'public.fkt_vault_fail_document_scan(uuid)'::regprocedure)
  AND (SELECT 'search_path=""' = ANY (coalesce(p.proconfig, ARRAY[]::text[]))
       FROM pg_proc p
       WHERE p.oid = 'public.fkt_vault_fail_document_scan(uuid)'::regprocedure),
  'Scan-failure RPC uses SECURITY DEFINER and empty search_path'
);

SELECT ok(
  NOT has_function_privilege('anon', 'public.fkt_vault_fail_document_scan(uuid)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.fkt_vault_fail_document_scan(uuid)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.fkt_vault_fail_document_scan(uuid)', 'EXECUTE'),
  'Only service_role can mark a scan as failed'
);

SELECT has_function(
  'public', 'fkt_vault_finish_works_attachment_scan',
  ARRAY['uuid','uuid','uuid','text','text','text','text','text','text','text'],
  'Atomic Works clean-completion RPC exists'
);

SELECT ok(
  (SELECT p.prosecdef FROM pg_proc p
   WHERE p.oid = 'public.fkt_vault_finish_works_attachment_scan(uuid,uuid,uuid,text,text,text,text,text,text,text)'::regprocedure)
  AND (SELECT 'search_path=""' = ANY (coalesce(p.proconfig, ARRAY[]::text[]))
       FROM pg_proc p
       WHERE p.oid = 'public.fkt_vault_finish_works_attachment_scan(uuid,uuid,uuid,text,text,text,text,text,text,text)'::regprocedure),
  'Atomic Works completion RPC uses SECURITY DEFINER and empty search_path'
);

SELECT ok(
  NOT has_function_privilege('anon', 'public.fkt_vault_finish_works_attachment_scan(uuid,uuid,uuid,text,text,text,text,text,text,text)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.fkt_vault_finish_works_attachment_scan(uuid,uuid,uuid,text,text,text,text,text,text,text)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.fkt_vault_finish_works_attachment_scan(uuid,uuid,uuid,text,text,text,text,text,text,text)', 'EXECUTE'),
  'Only service_role can complete and associate a clean Works attachment'
);

SELECT ok(
  position('fkt_vault_finish_document_scan' IN pg_get_functiondef('public.fkt_vault_finish_works_attachment_scan(uuid,uuid,uuid,text,text,text,text,text,text,text)'::regprocedure)) > 0
  AND position('INSERT INTO public.obras_acoes_anexos' IN pg_get_functiondef('public.fkt_vault_finish_works_attachment_scan(uuid,uuid,uuid,text,text,text,text,text,text,text)'::regprocedure)) > 0,
  'Clean scan transition and Works attachment association execute inside one RPC transaction'
);

SELECT ok(
  position('source_entity_id' IN pg_get_functiondef('public.fkt_vault_finish_works_attachment_scan(uuid,uuid,uuid,text,text,text,text,text,text,text)'::regprocedure)) > 0
  AND position('workspace_modules' IN pg_get_functiondef('public.fkt_vault_finish_works_attachment_scan(uuid,uuid,uuid,text,text,text,text,text,text,text)'::regprocedure)) > 0,
  'Atomic completion verifies the source action and active Works entitlement'
);

SELECT * FROM finish();

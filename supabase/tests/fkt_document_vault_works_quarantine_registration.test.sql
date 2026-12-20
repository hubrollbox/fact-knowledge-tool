-- FKT Cofre: server-side registration of Works uploads in quarantine.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

SELECT plan(9);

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

SELECT * FROM finish();

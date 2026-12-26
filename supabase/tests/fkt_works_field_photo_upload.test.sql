-- FKT Works photos: quarantine-only uploads and atomic clean finalization.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

SELECT plan(18);

SELECT has_table(
  'private', 'fkt_works_photo_uploads',
  'Private table stores Works photo upload context'
);

SELECT ok(
  NOT has_table_privilege('anon', 'private.fkt_works_photo_uploads', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'private.fkt_works_photo_uploads', 'SELECT')
  AND NOT has_table_privilege('service_role', 'private.fkt_works_photo_uploads', 'SELECT'),
  'No application role can read the private upload context directly'
);

SELECT has_function(
  'public', 'fkt_vault_register_works_photo_quarantine_upload',
  ARRAY[
    'uuid','uuid','uuid','uuid','uuid','uuid','uuid','uuid',
    'text','text','text','bigint','text','text','timestamp with time zone',
    'double precision','double precision'
  ],
  'Photo quarantine registration RPC exists'
);

SELECT ok(
  (SELECT p.prosecdef
   FROM pg_proc p
   WHERE p.oid = 'public.fkt_vault_register_works_photo_quarantine_upload(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,text,text,text,bigint,text,text,timestamptz,double precision,double precision)'::regprocedure)
  AND ('search_path=""' = ANY (
    SELECT unnest(coalesce(p.proconfig, ARRAY[]::text[]))
    FROM pg_proc p
    WHERE p.oid = 'public.fkt_vault_register_works_photo_quarantine_upload(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,text,text,text,bigint,text,text,timestamptz,double precision,double precision)'::regprocedure
  )),
  'Registration RPC uses SECURITY DEFINER and empty search_path'
);

SELECT ok(
  NOT has_function_privilege('anon', 'public.fkt_vault_register_works_photo_quarantine_upload(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,text,text,text,bigint,text,text,timestamptz,double precision,double precision)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.fkt_vault_register_works_photo_quarantine_upload(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,text,text,text,bigint,text,text,timestamptz,double precision,double precision)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.fkt_vault_register_works_photo_quarantine_upload(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,text,text,text,bigint,text,text,timestamptz,double precision,double precision)', 'EXECUTE'),
  'Only service_role can register quarantine uploads'
);

SELECT has_function(
  'public', 'fkt_vault_get_works_photo_upload_status',
  ARRAY['uuid','uuid'],
  'Authorized idempotent retry status RPC exists'
);

SELECT ok(
  has_function_privilege('service_role', 'public.fkt_vault_get_works_photo_upload_status(uuid,uuid)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.fkt_vault_get_works_photo_upload_status(uuid,uuid)', 'EXECUTE'),
  'Only service_role can query retry state after passing the actor identity'
);

SELECT has_function(
  'public', 'fkt_vault_finish_works_photo_scan',
  ARRAY['uuid','uuid','text','text','text','text','text','text'],
  'Atomic Works photo scan finalizer exists'
);

SELECT ok(
  (SELECT p.prosecdef
   FROM pg_proc p
   WHERE p.oid = 'public.fkt_vault_finish_works_photo_scan(uuid,uuid,text,text,text,text,text,text)'::regprocedure)
  AND has_function_privilege('service_role', 'public.fkt_vault_finish_works_photo_scan(uuid,uuid,text,text,text,text,text,text)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.fkt_vault_finish_works_photo_scan(uuid,uuid,text,text,text,text,text,text)', 'EXECUTE'),
  'Only service_role can finalize a clean photo'
);

SELECT ok(
  position('obras-fotos' IN pg_get_functiondef('public.fkt_vault_finish_works_photo_scan(uuid,uuid,text,text,text,text,text,text)'::regprocedure)) > 0
  AND position('fkt_vault_finish_document_scan' IN pg_get_functiondef('public.fkt_vault_finish_works_photo_scan(uuid,uuid,text,text,text,text,text,text)'::regprocedure)) > 0
  AND position('storage.buckets' IN pg_get_functiondef('public.fkt_vault_finish_document_scan(uuid,text,text,text,text,text,text,text,text)'::regprocedure)) > 0
  AND position('b.public = false' IN pg_get_functiondef('public.fkt_vault_finish_document_scan(uuid,text,text,text,text,text,text,text,text)'::regprocedure)) > 0,
  'Photo finalizer selects the Works photo bucket and shared RPC validates private destinations'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'obras_fotos_storage_insert'
  ),
  'Authenticated clients no longer have the legacy direct photo upload policy'
);

SELECT ok(
  NOT has_function_privilege(
    'authenticated',
    'public.obras_campo_registar_fotografia(uuid,uuid,uuid,uuid,text,uuid,text,timestamptz,double precision,double precision)',
    'EXECUTE'
  ),
  'Legacy Campo RPC cannot register photos outside quarantine'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'obras_fotos'
      AND policyname = 'obras_fotos_insert'
  )
  AND (
    SELECT position('f7140000-0000-4000-8000-000000000001' IN pg_get_expr(polwithcheck, polrelid)) > 0
       AND position('FKT Demo Workspace' IN pg_get_expr(polwithcheck, polrelid)) > 0
    FROM pg_policy
    WHERE polrelid = 'public.obras_fotos'::regclass
      AND polname = 'obras_fotos_demo_seed_insert'
  ),
  'Direct metadata insertion is restricted to the fixed synthetic Demo photo'
);

SELECT ok(
  position('owner_id' IN coalesce((
    SELECT with_check FROM pg_policies
    WHERE schemaname='storage' AND tablename='objects'
      AND policyname='obras_fotos_demo_seed_insert'
  ),'')) > 0
  AND position('auth.uid()' IN coalesce((
    SELECT with_check FROM pg_policies
    WHERE schemaname='storage' AND tablename='objects'
      AND policyname='obras_fotos_demo_seed_insert'
  ),'')) > 0,
  'The fixed Demo Storage exception is bound to the authenticated uploader'
);

SELECT ok(
  position('fkt-vault-quarantine' IN pg_get_functiondef('public.fkt_vault_register_works_photo_quarantine_upload(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,text,text,text,bigint,text,text,timestamptz,double precision,double precision)'::regprocedure)) > 0
  AND position('workspace_module_is_active' IN pg_get_functiondef('public.fkt_vault_register_works_photo_quarantine_upload(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,text,text,text,bigint,text,text,timestamptz,double precision,double precision)'::regprocedure)) > 0,
  'Registration requires a quarantine object and active Works entitlement'
);

SELECT ok(
  position('obras_acoes_registos' IN pg_get_functiondef('public.fkt_vault_finish_works_photo_scan(uuid,uuid,text,text,text,text,text,text)'::regprocedure)) > 0
  AND position('private.obras_campo_idempotencia' IN pg_get_functiondef('public.fkt_vault_finish_works_photo_scan(uuid,uuid,text,text,text,text,text,text)'::regprocedure))
    > 0,
  'Campo finalization creates the action link and records idempotency atomically'
);

SELECT ok(to_regprocedure('public.fkt_vault_can_upload_works_photo(uuid,uuid,uuid)') IS NOT NULL,
  'Works photo upload authorization preflight exists');
SELECT ok(has_function_privilege('authenticated','public.fkt_vault_can_upload_works_photo(uuid,uuid,uuid)','EXECUTE')
  AND NOT has_function_privilege('anon','public.fkt_vault_can_upload_works_photo(uuid,uuid,uuid)','EXECUTE'),
  'Only authenticated users can invoke Works photo upload authorization preflight');
SELECT * FROM finish();

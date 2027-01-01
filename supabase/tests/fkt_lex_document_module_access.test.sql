-- Lex document rows and Storage objects require active juridico module access.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(11);

SELECT ok(
  to_regprocedure('private.workspace_module_is_active(uuid,text)') IS NOT NULL,
  'Shared workspace module activation predicate exists'
);

SELECT ok(
  position('juridico' IN (
    SELECT qual FROM pg_policies
    WHERE schemaname='public' AND tablename='juridico_documentos'
      AND policyname='juridico_documentos_select'
  )) > 0,
  'Lex document rows require active juridico module for reading'
);

SELECT ok(
  (SELECT with_check = 'false' FROM pg_policies
    WHERE schemaname='public' AND tablename='juridico_documentos'
      AND policyname='juridico_documentos_insert')
  AND position('workspace_module_is_active' IN pg_get_functiondef(
    'public.fkt_vault_register_lex_document_quarantine_upload(uuid,uuid,uuid,uuid,uuid,text,text,text,text,date,text,text,bigint,text)'::regprocedure
  )) > 0
  AND NOT has_function_privilege('authenticated',
    'public.fkt_vault_register_lex_document_quarantine_upload(uuid,uuid,uuid,uuid,uuid,text,text,text,text,date,text,text,bigint,text)', 'EXECUTE')
  AND has_function_privilege('service_role',
    'public.fkt_vault_register_lex_document_quarantine_upload(uuid,uuid,uuid,uuid,uuid,text,text,text,text,date,text,text,bigint,text)', 'EXECUTE'),
  'Lex document insertion is restricted to the quarantine registration service, which checks active module access'
);

SELECT ok(
  position('juridico' IN (
    SELECT qual FROM pg_policies
    WHERE schemaname='public' AND tablename='juridico_documentos'
      AND policyname='juridico_documentos_update'
  )) > 0
  AND position('juridico' IN (
    SELECT with_check FROM pg_policies
    WHERE schemaname='public' AND tablename='juridico_documentos'
      AND policyname='juridico_documentos_update'
  )) > 0,
  'Lex document updates require active module before and after the change'
);

SELECT ok(
  position('juridico' IN (
    SELECT qual FROM pg_policies
    WHERE schemaname='public' AND tablename='juridico_documentos'
      AND policyname='juridico_documentos_delete'
  )) > 0,
  'Lex document deletion requires active module'
);

SELECT ok(
  position('juridico' IN (
    SELECT qual FROM pg_policies
    WHERE schemaname='storage' AND tablename='objects'
      AND policyname='fkt_lex_documents_workspace_select'
  )) > 0,
  'Lex Storage reads require active module'
);

SELECT ok(
  to_regprocedure('private.fkt_lex_storage_object_is_clean(uuid,uuid,text)') IS NOT NULL
  AND has_function_privilege('authenticated',
    'private.fkt_lex_storage_object_is_clean(uuid,uuid,text)', 'EXECUTE')
  AND position('fkt_lex_storage_object_is_clean' IN (
    SELECT qual FROM pg_policies
    WHERE schemaname='storage' AND tablename='objects'
      AND policyname='fkt_lex_documents_workspace_select'
  )) > 0
  AND position('security_status = ''clean''' IN pg_get_functiondef(
    'private.fkt_lex_storage_object_is_clean(uuid,uuid,text)'::regprocedure
  )) > 0,
  'Lex Storage reads require the canonical Vault version to have a clean scan result'
);

SELECT ok(
  (SELECT position('false' IN with_check) > 0
      AND position('documentos' IN with_check) > 0
    FROM pg_policies
    WHERE schemaname='storage' AND tablename='objects'
      AND policyname='fkt_lex_documents_workspace_insert'),
  'Direct Lex uploads to the final Storage bucket are blocked; uploads must enter quarantine'
);

SELECT ok(
  position('juridico' IN (
    SELECT qual FROM pg_policies
    WHERE schemaname='storage' AND tablename='objects'
      AND policyname='fkt_lex_documents_workspace_update'
  )) > 0
  AND position('juridico' IN (
    SELECT with_check FROM pg_policies
    WHERE schemaname='storage' AND tablename='objects'
      AND policyname='fkt_lex_documents_workspace_update'
  )) > 0,
  'Lex Storage updates require active module before and after the change'
);

SELECT ok(
  position('juridico' IN (
    SELECT qual FROM pg_policies
    WHERE schemaname='storage' AND tablename='objects'
      AND policyname='fkt_lex_documents_workspace_delete'
  )) > 0,
  'Lex Storage deletion requires active module'
);

SELECT is(
  private.workspace_module_is_active('00000000-0000-0000-0000-000000000001'::uuid, 'juridico'),
  false,
  'A workspace without an active Lex subscription is denied'
);

SELECT * FROM finish();
ROLLBACK;

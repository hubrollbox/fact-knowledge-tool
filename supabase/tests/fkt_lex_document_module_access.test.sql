-- Lex document rows and Storage objects require active juridico module access.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(10);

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
  position('juridico' IN (
    SELECT with_check FROM pg_policies
    WHERE schemaname='public' AND tablename='juridico_documentos'
      AND policyname='juridico_documentos_insert'
  )) > 0,
  'Lex document rows require active juridico module for insertion'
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
  position('juridico' IN (
    SELECT with_check FROM pg_policies
    WHERE schemaname='storage' AND tablename='objects'
      AND policyname='fkt_lex_documents_workspace_insert'
  )) > 0,
  'Lex Storage uploads require active module'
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

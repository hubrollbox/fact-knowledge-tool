-- Issue #42: only registered document-version objects may be downloaded.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(3);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'obras_documentos_storage_select'
      AND cmd = 'SELECT'
  ),
  'Private document bucket has a dedicated read policy'
);

SELECT ok(
  position('obras_documento_versoes' in coalesce((
    SELECT qual FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'obras_documentos_storage_select'
  ), '')) > 0
  AND position('storage_path' in coalesce((
    SELECT qual FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'obras_documentos_storage_select'
  ), '')) > 0,
  'Downloads require a matching registered document version path'
);

SELECT ok(
  position('workspace_id' in coalesce((
    SELECT qual FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'obras_documentos_storage_select'
  ), '')) > 0
  AND position('obra_id' in coalesce((
    SELECT qual FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'obras_documentos_storage_select'
  ), '')) > 0,
  'Registered version must belong to the workspace and work identified by the storage path'
);

SELECT * FROM finish();
ROLLBACK;

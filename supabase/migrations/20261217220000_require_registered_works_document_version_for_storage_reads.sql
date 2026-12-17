-- Restrict document downloads to files registered as a document version.
-- Upload remains possible before metadata registration; reads are not.
BEGIN;

DROP POLICY IF EXISTS obras_documentos_storage_select ON storage.objects;

CREATE POLICY obras_documentos_storage_select
  ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'obras-documentos'
    AND private.obras_can_read(((storage.foldername(name))[1])::uuid)
    AND private.workspace_module_is_active(((storage.foldername(name))[1])::uuid, 'obras')
    AND EXISTS (
      SELECT 1
      FROM public.obras o
      WHERE o.id = ((storage.foldername(name))[2])::uuid
        AND o.workspace_id = ((storage.foldername(name))[1])::uuid
    )
    AND EXISTS (
      SELECT 1
      FROM public.obras_documento_versoes v
      WHERE v.storage_path = name
        AND v.workspace_id = ((storage.foldername(name))[1])::uuid
        AND v.obra_id = ((storage.foldername(name))[2])::uuid
    )
  );

COMMIT;

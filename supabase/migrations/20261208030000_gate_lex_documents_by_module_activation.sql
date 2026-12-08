-- Gate FKT Lex document rows and private Storage objects on the active Lex module.
-- Lex uses module_slug='juridico' (the canonical slug used by checkout).
BEGIN;

DROP POLICY IF EXISTS juridico_documentos_select ON public.juridico_documentos;
CREATE POLICY juridico_documentos_select
  ON public.juridico_documentos
  FOR SELECT TO authenticated
  USING (
    private.workspace_can_read(workspace_id)
    AND private.workspace_module_is_active(workspace_id, 'juridico')
  );

DROP POLICY IF EXISTS juridico_documentos_insert ON public.juridico_documentos;
CREATE POLICY juridico_documentos_insert
  ON public.juridico_documentos
  FOR INSERT TO authenticated
  WITH CHECK (
    private.workspace_can_write(workspace_id)
    AND private.workspace_module_is_active(workspace_id, 'juridico')
  );

DROP POLICY IF EXISTS juridico_documentos_update ON public.juridico_documentos;
CREATE POLICY juridico_documentos_update
  ON public.juridico_documentos
  FOR UPDATE TO authenticated
  USING (
    private.workspace_can_write(workspace_id)
    AND private.workspace_module_is_active(workspace_id, 'juridico')
  )
  WITH CHECK (
    private.workspace_can_write(workspace_id)
    AND private.workspace_module_is_active(workspace_id, 'juridico')
  );

DROP POLICY IF EXISTS juridico_documentos_delete ON public.juridico_documentos;
CREATE POLICY juridico_documentos_delete
  ON public.juridico_documentos
  FOR DELETE TO authenticated
  USING (
    private.workspace_can_write(workspace_id)
    AND private.workspace_module_is_active(workspace_id, 'juridico')
  );

-- Lex objects follow: <uploader_user_id>/<workspace_id>/<process_id>/<filename>.
-- Keep legacy two-folder personal documents unaffected.
DROP POLICY IF EXISTS fkt_lex_documents_workspace_select ON storage.objects;
CREATE POLICY fkt_lex_documents_workspace_select
  ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'documentos'
    AND cardinality(storage.foldername(name)) = 3
    AND private.workspace_can_read(((storage.foldername(name))[2])::uuid)
    AND private.workspace_module_is_active(((storage.foldername(name))[2])::uuid, 'juridico')
    AND EXISTS (
      SELECT 1
      FROM public.juridico_processos p
      WHERE p.id = ((storage.foldername(name))[3])::uuid
        AND p.workspace_id = ((storage.foldername(name))[2])::uuid
    )
  );

DROP POLICY IF EXISTS fkt_lex_documents_workspace_insert ON storage.objects;
CREATE POLICY fkt_lex_documents_workspace_insert
  ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'documentos'
    AND cardinality(storage.foldername(name)) = 3
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND private.workspace_can_write(((storage.foldername(name))[2])::uuid)
    AND private.workspace_module_is_active(((storage.foldername(name))[2])::uuid, 'juridico')
    AND EXISTS (
      SELECT 1
      FROM public.juridico_processos p
      WHERE p.id = ((storage.foldername(name))[3])::uuid
        AND p.workspace_id = ((storage.foldername(name))[2])::uuid
    )
  );

DROP POLICY IF EXISTS fkt_lex_documents_workspace_update ON storage.objects;
CREATE POLICY fkt_lex_documents_workspace_update
  ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'documentos'
    AND cardinality(storage.foldername(name)) = 3
    AND private.workspace_can_write(((storage.foldername(name))[2])::uuid)
    AND private.workspace_module_is_active(((storage.foldername(name))[2])::uuid, 'juridico')
    AND EXISTS (
      SELECT 1
      FROM public.juridico_processos p
      WHERE p.id = ((storage.foldername(name))[3])::uuid
        AND p.workspace_id = ((storage.foldername(name))[2])::uuid
    )
  )
  WITH CHECK (
    bucket_id = 'documentos'
    AND cardinality(storage.foldername(name)) = 3
    AND private.workspace_can_write(((storage.foldername(name))[2])::uuid)
    AND private.workspace_module_is_active(((storage.foldername(name))[2])::uuid, 'juridico')
    AND EXISTS (
      SELECT 1
      FROM public.juridico_processos p
      WHERE p.id = ((storage.foldername(name))[3])::uuid
        AND p.workspace_id = ((storage.foldername(name))[2])::uuid
    )
  );

DROP POLICY IF EXISTS fkt_lex_documents_workspace_delete ON storage.objects;
CREATE POLICY fkt_lex_documents_workspace_delete
  ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'documentos'
    AND cardinality(storage.foldername(name)) = 3
    AND private.workspace_can_write(((storage.foldername(name))[2])::uuid)
    AND private.workspace_module_is_active(((storage.foldername(name))[2])::uuid, 'juridico')
    AND EXISTS (
      SELECT 1
      FROM public.juridico_processos p
      WHERE p.id = ((storage.foldername(name))[3])::uuid
        AND p.workspace_id = ((storage.foldername(name))[2])::uuid
    )
  );

COMMIT;

-- Gate the Works document archive on the canonical workspace module activation.
-- Keep Core workspace membership generic; module entitlement is an additional,
-- reusable predicate applied only to module-owned data policies.
BEGIN;

CREATE OR REPLACE FUNCTION private.workspace_module_is_active(
  _workspace_id uuid,
  _module_slug text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_modules wm
    WHERE wm.workspace_id = _workspace_id
      AND wm.module_slug = _module_slug
      AND wm.is_active IS TRUE
  );
$function$;

REVOKE ALL ON FUNCTION private.workspace_module_is_active(uuid, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.workspace_module_is_active(uuid, text)
  TO authenticated;

DROP POLICY IF EXISTS obras_documentos_select ON public.obras_documentos;
CREATE POLICY obras_documentos_select
  ON public.obras_documentos
  FOR SELECT TO authenticated
  USING (
    private.workspace_can_read(workspace_id)
    AND private.workspace_module_is_active(workspace_id, 'obras')
  );

DROP POLICY IF EXISTS obras_documentos_insert ON public.obras_documentos;
CREATE POLICY obras_documentos_insert
  ON public.obras_documentos
  FOR INSERT TO authenticated
  WITH CHECK (
    private.workspace_can_write(workspace_id)
    AND private.workspace_module_is_active(workspace_id, 'obras')
    AND created_by = auth.uid()
  );

DROP POLICY IF EXISTS obras_documentos_update ON public.obras_documentos;
CREATE POLICY obras_documentos_update
  ON public.obras_documentos
  FOR UPDATE TO authenticated
  USING (
    private.workspace_can_write(workspace_id)
    AND private.workspace_module_is_active(workspace_id, 'obras')
  )
  WITH CHECK (
    private.workspace_can_write(workspace_id)
    AND private.workspace_module_is_active(workspace_id, 'obras')
  );

DROP POLICY IF EXISTS obras_documentos_delete_empty ON public.obras_documentos;
CREATE POLICY obras_documentos_delete_empty
  ON public.obras_documentos
  FOR DELETE TO authenticated
  USING (
    private.workspace_can_write(workspace_id)
    AND private.workspace_module_is_active(workspace_id, 'obras')
    AND NOT EXISTS (
      SELECT 1
      FROM public.obras_documento_versoes v
      WHERE v.documento_id = obras_documentos.id
    )
  );

DROP POLICY IF EXISTS obras_documento_versoes_select ON public.obras_documento_versoes;
CREATE POLICY obras_documento_versoes_select
  ON public.obras_documento_versoes
  FOR SELECT TO authenticated
  USING (
    private.workspace_can_read(workspace_id)
    AND private.workspace_module_is_active(workspace_id, 'obras')
  );

DROP POLICY IF EXISTS obras_documento_versoes_insert ON public.obras_documento_versoes;
CREATE POLICY obras_documento_versoes_insert
  ON public.obras_documento_versoes
  FOR INSERT TO authenticated
  WITH CHECK (
    private.workspace_can_write(workspace_id)
    AND private.workspace_module_is_active(workspace_id, 'obras')
    AND uploaded_by = auth.uid()
  );

DROP POLICY IF EXISTS obras_documentos_ligacoes_select ON public.obras_documentos_ligacoes;
CREATE POLICY obras_documentos_ligacoes_select
  ON public.obras_documentos_ligacoes
  FOR SELECT TO authenticated
  USING (
    private.workspace_can_read(workspace_id)
    AND private.workspace_module_is_active(workspace_id, 'obras')
  );

DROP POLICY IF EXISTS obras_documentos_ligacoes_insert ON public.obras_documentos_ligacoes;
CREATE POLICY obras_documentos_ligacoes_insert
  ON public.obras_documentos_ligacoes
  FOR INSERT TO authenticated
  WITH CHECK (
    private.workspace_can_write(workspace_id)
    AND private.workspace_module_is_active(workspace_id, 'obras')
    AND created_by = auth.uid()
  );

DROP POLICY IF EXISTS obras_documentos_ligacoes_delete ON public.obras_documentos_ligacoes;
CREATE POLICY obras_documentos_ligacoes_delete
  ON public.obras_documentos_ligacoes
  FOR DELETE TO authenticated
  USING (
    private.workspace_can_write(workspace_id)
    AND private.workspace_module_is_active(workspace_id, 'obras')
  );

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
  );

DROP POLICY IF EXISTS obras_documentos_storage_insert ON storage.objects;
CREATE POLICY obras_documentos_storage_insert
  ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'obras-documentos'
    AND private.obras_can_write(((storage.foldername(name))[1])::uuid)
    AND private.workspace_module_is_active(((storage.foldername(name))[1])::uuid, 'obras')
    AND EXISTS (
      SELECT 1
      FROM public.obras o
      WHERE o.id = ((storage.foldername(name))[2])::uuid
        AND o.workspace_id = ((storage.foldername(name))[1])::uuid
    )
  );

DROP POLICY IF EXISTS obras_documentos_storage_delete_orphan ON storage.objects;
CREATE POLICY obras_documentos_storage_delete_orphan
  ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'obras-documentos'
    AND private.obras_can_write(((storage.foldername(name))[1])::uuid)
    AND private.workspace_module_is_active(((storage.foldername(name))[1])::uuid, 'obras')
    AND NOT EXISTS (
      SELECT 1
      FROM public.obras_documento_versoes v
      WHERE v.storage_path = name
    )
  );

-- Action attachments reference archived document versions, so they share the
-- same module gate as the underlying document archive.
DROP POLICY IF EXISTS obras_acao_anexos_storage_select ON storage.objects;
CREATE POLICY obras_acao_anexos_storage_select
  ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'obras-acoes-anexos'
    AND cardinality(storage.foldername(name)) = 4
    AND private.obras_can_read(((storage.foldername(name))[1])::uuid)
    AND private.workspace_module_is_active(((storage.foldername(name))[1])::uuid, 'obras')
    AND EXISTS (
      SELECT 1
      FROM public.obras_acoes_anexos a
      JOIN public.obras_documento_versoes v
        ON v.id = a.documento_versao_id
       AND v.workspace_id = a.workspace_id
       AND v.obra_id = a.obra_id
      WHERE v.storage_path = name
        AND a.workspace_id = ((storage.foldername(name))[1])::uuid
        AND a.obra_id = ((storage.foldername(name))[2])::uuid
    )
  );

COMMIT;

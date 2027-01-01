BEGIN;

-- A final-bucket object is not readable merely because it has the right
-- workspace/process path. The corresponding canonical Vault version must
-- already be marked clean by the trusted scan-finalization RPC.
CREATE OR REPLACE FUNCTION private.fkt_lex_storage_object_is_clean(
  _workspace_id uuid,
  _process_id uuid,
  _storage_path text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT COALESCE(
    private.workspace_can_read(_workspace_id)
    AND private.workspace_module_is_active(_workspace_id, 'juridico')
    AND EXISTS (
      SELECT 1
      FROM private.fkt_document_versions v
      JOIN public.juridico_processos p
        ON p.id = _process_id
       AND p.workspace_id = v.workspace_id
      WHERE v.workspace_id = _workspace_id
        AND v.storage_bucket = 'documentos'
        AND v.storage_path = _storage_path
        AND v.security_status = 'clean'
    ),
    false
  );
$function$;

REVOKE ALL ON FUNCTION private.fkt_lex_storage_object_is_clean(uuid, uuid, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.fkt_lex_storage_object_is_clean(uuid, uuid, text)
  TO authenticated;

DROP POLICY IF EXISTS fkt_lex_documents_workspace_select ON storage.objects;
CREATE POLICY fkt_lex_documents_workspace_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'documentos'
    AND cardinality(storage.foldername(name)) = 3
    AND private.workspace_can_read(((storage.foldername(name))[2])::uuid)
    AND private.workspace_module_is_active(((storage.foldername(name))[2])::uuid, 'juridico')
    AND EXISTS (
      SELECT 1 FROM public.juridico_processos p
      WHERE p.id = ((storage.foldername(name))[3])::uuid
        AND p.workspace_id = ((storage.foldername(name))[2])::uuid
    )
    AND private.fkt_lex_storage_object_is_clean(
      ((storage.foldername(name))[2])::uuid,
      ((storage.foldername(name))[3])::uuid,
      name
    )
  );

COMMENT ON FUNCTION private.fkt_lex_storage_object_is_clean(uuid, uuid, text) IS
  'Permite leitura de objectos Storage Lex apenas depois de a versão canónica do Cofre estar marcada clean; bloqueia objectos promovidos cujo RPC de finalização falhou.';

COMMIT;

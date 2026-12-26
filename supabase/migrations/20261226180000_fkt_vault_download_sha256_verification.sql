BEGIN;

-- Resolve only clean private objects whose upload and scanner digests agree.
-- The Edge Function verifies the downloaded bytes against both values before
-- recording the download and streaming the file to the authenticated Owner.
CREATE OR REPLACE FUNCTION public.fkt_vault_resolve_owner_download_integrity(
  _actor_id uuid,
  _workspace_id uuid,
  _document_id uuid,
  _version_id uuid
)
RETURNS TABLE (
  document_id uuid,
  version_id uuid,
  storage_bucket text,
  storage_path text,
  original_name text,
  detected_mime_type text,
  byte_size bigint,
  checksum_sha256 text,
  scan_sha256 text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF _actor_id IS NULL OR _workspace_id IS NULL
     OR _document_id IS NULL OR _version_id IS NULL
     OR NOT public.workspace_is_owner(_workspace_id, _actor_id) THEN
    RAISE EXCEPTION 'Acesso documental não autorizado' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT d.id, v.id, v.storage_bucket, v.storage_path,
         v.original_name, v.detected_mime_type, v.byte_size,
         v.checksum_sha256, v.scan_sha256
  FROM private.fkt_documents d
  JOIN private.fkt_document_versions v
    ON v.document_id = d.id
   AND v.workspace_id = d.workspace_id
  WHERE d.id = _document_id
    AND d.workspace_id = _workspace_id
    AND d.archived_at IS NULL
    AND v.id = _version_id
    AND v.security_status = 'clean'
    AND v.checksum_sha256 ~ '^[0-9a-f]{64}$'
    AND v.scan_sha256 = v.checksum_sha256
    AND v.storage_bucket <> 'fkt-vault-quarantine'
    AND EXISTS (
      SELECT 1 FROM storage.buckets b
      WHERE b.id = v.storage_bucket AND b.public IS FALSE
    );

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Documento indisponível ou sem integridade confirmada'
      USING ERRCODE = 'P0002';
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_vault_resolve_owner_download_integrity(uuid, uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_vault_resolve_owner_download_integrity(uuid, uuid, uuid, uuid)
  TO service_role;

COMMENT ON FUNCTION public.fkt_vault_resolve_owner_download_integrity(uuid, uuid, uuid, uuid) IS
  'Resolve apenas versões clean de buckets privados e devolve os hashes de upload e scanner ao serviço de leitura; a Edge Function tem de validar os bytes descarregados antes de os entregar.';

COMMIT;

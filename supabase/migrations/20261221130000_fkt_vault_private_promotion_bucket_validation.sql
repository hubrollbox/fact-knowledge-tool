BEGIN;

-- The shared scanner RPC must support every private destination bucket used
-- by module-specific promotion wrappers, not only Works action attachments.
CREATE OR REPLACE FUNCTION public.fkt_vault_finish_document_scan(
  _version_id uuid,
  _status text,
  _scan_sha256 text,
  _detected_mime_type text,
  _engine text,
  _engine_version text,
  _signature_version text,
  _promoted_storage_bucket text,
  _promoted_storage_path text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_updated integer;
  v_engine text;
BEGIN
  IF _version_id IS NULL OR _status IS NULL
     OR _status NOT IN ('clean', 'infected', 'unsupported', 'error')
     OR _scan_sha256 IS NULL OR _scan_sha256 !~ '^[0-9a-f]{64}$'
     OR NULLIF(btrim(_detected_mime_type), '') IS NULL
     OR NULLIF(btrim(_engine), '') IS NULL
     OR NULLIF(btrim(_engine_version), '') IS NULL
     OR NULLIF(btrim(_signature_version), '') IS NULL
     OR (_status = 'clean' AND (
       NULLIF(btrim(_promoted_storage_bucket), '') IS NULL
       OR NULLIF(btrim(_promoted_storage_path), '') IS NULL
       OR NOT EXISTS (
         SELECT 1
         FROM storage.buckets b
         JOIN storage.objects o ON o.bucket_id = b.id
         WHERE b.id = _promoted_storage_bucket
           AND b.public = false
           AND o.name = _promoted_storage_path
           AND _promoted_storage_path = (
             SELECT v.storage_path
             FROM private.fkt_document_versions v
             WHERE v.id = _version_id
           )
           AND (o.metadata->>'size')::bigint = (
             SELECT v.byte_size
             FROM private.fkt_document_versions v
             WHERE v.id = _version_id
           )
           AND lower(o.metadata->>'mimetype') = lower(btrim(_detected_mime_type))
       )
     )) THEN
    RAISE EXCEPTION 'Resultado antimalware inválido' USING ERRCODE = '22023';
  END IF;

  v_engine := btrim(_engine) || ' ' || btrim(_engine_version);

  UPDATE private.fkt_document_versions
  SET security_status = _status,
      scan_sha256 = _scan_sha256,
      detected_mime_type = btrim(_detected_mime_type),
      scan_engine = v_engine,
      scan_signature_version = btrim(_signature_version),
      storage_bucket = CASE WHEN _status = 'clean' THEN _promoted_storage_bucket ELSE storage_bucket END,
      storage_path = CASE WHEN _status = 'clean' THEN _promoted_storage_path ELSE storage_path END
  WHERE id = _version_id
    AND security_status = 'scanning';

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  IF v_updated <> 1 THEN
    RAISE EXCEPTION 'A versão não está em análise ou já foi concluída' USING ERRCODE = '23514';
  END IF;
END;
$function$;

COMMENT ON FUNCTION public.fkt_vault_finish_document_scan(uuid,text,text,text,text,text,text,text,text) IS
  'Regista um resultado antimalware autenticado. Para estado clean, exige objecto promovido no caminho esperado, num bucket Storage privado, com tamanho e MIME correspondentes. Apenas service_role.';

COMMIT;

BEGIN;

ALTER TABLE public.documentos
  ADD COLUMN IF NOT EXISTS security_status text NOT NULL DEFAULT 'legacy',
  ADD COLUMN IF NOT EXISTS checksum_sha256 text,
  ADD COLUMN IF NOT EXISTS scan_sha256 text,
  ADD COLUMN IF NOT EXISTS scan_engine text,
  ADD COLUMN IF NOT EXISTS scan_engine_version text,
  ADD COLUMN IF NOT EXISTS scan_signature_version text,
  ADD COLUMN IF NOT EXISTS scanned_at timestamptz;

ALTER TABLE public.documentos
  DROP CONSTRAINT IF EXISTS documentos_security_status_check;
ALTER TABLE public.documentos
  ADD CONSTRAINT documentos_security_status_check
  CHECK (security_status IN ('legacy','clean'));

ALTER TABLE public.documentos
  DROP CONSTRAINT IF EXISTS documentos_scan_evidence_check;
ALTER TABLE public.documentos
  ADD CONSTRAINT documentos_scan_evidence_check CHECK (
    (security_status='legacy' AND scanned_at IS NULL)
    OR
    (security_status='clean' AND checksum_sha256 ~ '^[0-9a-f]{64}$'
      AND scan_sha256=checksum_sha256
      AND scan_engine IS NOT NULL AND scan_engine_version IS NOT NULL
      AND scan_signature_version IS NOT NULL AND scanned_at IS NOT NULL)
  );

DROP POLICY IF EXISTS "Users manage own documentos" ON public.documentos;
DROP POLICY IF EXISTS "via_processo" ON public.documentos;
DROP POLICY IF EXISTS "via_dossier" ON public.documentos;
CREATE POLICY fkt_dossier_documents_select ON public.documentos
  FOR SELECT TO authenticated
  USING (public.get_processo_user_id(dossier_id)=auth.uid());
CREATE POLICY fkt_dossier_documents_insert_metadata_only ON public.documentos
  FOR INSERT TO authenticated
  WITH CHECK (
    storage_path IS NULL
    AND security_status='legacy'
    AND public.get_processo_user_id(dossier_id)=auth.uid()
  );
CREATE POLICY fkt_dossier_documents_delete ON public.documentos
  FOR DELETE TO authenticated
  USING (public.get_processo_user_id(dossier_id)=auth.uid());

DROP POLICY IF EXISTS "Authenticated users upload own documents" ON storage.objects;
DROP POLICY IF EXISTS fkt_dossier_documents_upload ON storage.objects;
CREATE POLICY fkt_dossier_documents_upload ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id='documentos' AND false);

CREATE TABLE IF NOT EXISTS private.fkt_dossier_document_scan_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  dossier_id uuid NOT NULL REFERENCES public.dossiers(id) ON DELETE RESTRICT,
  original_name text NOT NULL CHECK (char_length(btrim(original_name)) BETWEEN 1 AND 180),
  media_type text NOT NULL,
  file_size bigint NOT NULL CHECK (file_size BETWEEN 1 AND 10485760),
  checksum_sha256 text NOT NULL CHECK (checksum_sha256 ~ '^[0-9a-f]{64}
),
  scan_status text NOT NULL CHECK (scan_status IN ('clean','infected','unsupported','error')),
  scan_sha256 text,
  scan_engine text,
  scan_engine_version text,
  scan_signature_version text,
  scanned_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE private.fkt_dossier_document_scan_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.fkt_dossier_document_scan_attempts FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.fkt_vault_record_dossier_document_scan(
  _actor_id uuid,_dossier_id uuid,_original_name text,_media_type text,_file_size bigint,
  _checksum_sha256 text,_scan_status text,_scan_sha256 text,_scan_engine text,
  _scan_engine_version text,_scan_signature_version text
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE attempt_id uuid;
BEGIN
  IF _actor_id IS NULL OR _dossier_id IS NULL
    OR _original_name IS NULL OR char_length(btrim(_original_name)) NOT BETWEEN 1 AND 180
    OR _media_type NOT IN ('application/pdf','image/jpeg','image/png','image/webp')
    OR _file_size NOT BETWEEN 1 AND 10485760
    OR _checksum_sha256 IS NULL OR _checksum_sha256 !~ '^[0-9a-f]{64}

COMMIT;

    OR _scan_status NOT IN ('clean','infected','unsupported','error') THEN
    RAISE EXCEPTION 'Resultado de análise de dossier inválido' USING ERRCODE='22023';
  END IF;
  IF _scan_status='clean' AND (
    _scan_sha256 IS DISTINCT FROM _checksum_sha256 OR _scan_engine IS NULL
    OR _scan_engine_version IS NULL OR _scan_signature_version IS NULL
  ) THEN
    RAISE EXCEPTION 'Evidência de análise limpa inválida' USING ERRCODE='23514';
  END IF;
  IF NOT EXISTS(SELECT 1 FROM public.dossiers WHERE id=_dossier_id AND user_id=_actor_id) THEN
    RAISE EXCEPTION 'Dossier sem titular válido' USING ERRCODE='42501';
  END IF;
  INSERT INTO private.fkt_dossier_document_scan_attempts(
    actor_id,dossier_id,original_name,media_type,file_size,checksum_sha256,
    scan_status,scan_sha256,scan_engine,scan_engine_version,scan_signature_version
  ) VALUES (
    _actor_id,_dossier_id,btrim(_original_name),_media_type,_file_size,_checksum_sha256,
    _scan_status,_scan_sha256,_scan_engine,_scan_engine_version,_scan_signature_version
  ) RETURNING id INTO attempt_id;
  RETURN attempt_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.fkt_vault_record_dossier_document_scan(uuid,uuid,text,text,bigint,text,text,text,text,text,text)
  FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_vault_record_dossier_document_scan(uuid,uuid,text,text,bigint,text,text,text,text,text,text)
  TO service_role;


COMMIT;

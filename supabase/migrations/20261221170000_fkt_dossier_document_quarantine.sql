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
CREATE POLICY fkt_dossier_documents_update ON public.documentos
  FOR UPDATE TO authenticated
  USING (public.get_processo_user_id(dossier_id)=auth.uid())
  WITH CHECK (public.get_processo_user_id(dossier_id)=auth.uid());
CREATE POLICY fkt_dossier_documents_delete ON public.documentos
  FOR DELETE TO authenticated
  USING (public.get_processo_user_id(dossier_id)=auth.uid());

DROP POLICY IF EXISTS "Authenticated users upload own documents" ON storage.objects;
DROP POLICY IF EXISTS fkt_dossier_documents_upload ON storage.objects;
CREATE POLICY fkt_dossier_documents_upload ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id='documentos' AND false);

COMMIT;

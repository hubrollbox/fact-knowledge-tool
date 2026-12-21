BEGIN;

ALTER TABLE public.fkt_support_attachments
  ADD COLUMN IF NOT EXISTS security_status text NOT NULL DEFAULT 'legacy'
    CHECK (security_status IN ('legacy','clean')),
  ADD COLUMN IF NOT EXISTS checksum_sha256 text,
  ADD COLUMN IF NOT EXISTS scan_sha256 text,
  ADD COLUMN IF NOT EXISTS scan_engine text,
  ADD COLUMN IF NOT EXISTS scan_engine_version text,
  ADD COLUMN IF NOT EXISTS scan_signature_version text,
  ADD COLUMN IF NOT EXISTS scanned_at timestamptz;

DROP POLICY IF EXISTS fkt_support_attachments_insert ON public.fkt_support_attachments;
REVOKE INSERT ON public.fkt_support_attachments FROM authenticated;
DROP POLICY IF EXISTS fkt_support_files_insert ON storage.objects;
CREATE POLICY fkt_support_files_insert ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id='fkt-support-attachments' AND false);

COMMIT;

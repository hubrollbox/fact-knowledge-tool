BEGIN;

DROP POLICY IF EXISTS fkt_support_attachments_insert ON public.fkt_support_attachments;
REVOKE INSERT ON public.fkt_support_attachments FROM authenticated;
DROP POLICY IF EXISTS fkt_support_files_insert ON storage.objects;
CREATE POLICY fkt_support_files_insert ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id='fkt-support-attachments' AND false);

COMMIT;

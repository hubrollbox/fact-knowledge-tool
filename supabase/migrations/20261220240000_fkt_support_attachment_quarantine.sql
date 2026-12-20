BEGIN;

-- Support attachments have no workspace_id. Their upload authorization is
-- therefore enforced against ticket ownership/global-admin status in the
-- server-side Edge Function, not by the document-vault workspace model.
REVOKE INSERT ON TABLE public.fkt_support_attachments FROM anon, authenticated;
GRANT INSERT ON TABLE public.fkt_support_attachments TO service_role;
DROP POLICY IF EXISTS fkt_support_attachments_insert ON public.fkt_support_attachments;

DROP POLICY IF EXISTS fkt_support_files_insert ON storage.objects;
CREATE POLICY fkt_support_files_insert ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (false);

COMMIT;

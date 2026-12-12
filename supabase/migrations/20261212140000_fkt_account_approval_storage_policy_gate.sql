-- Close legacy Storage RLS paths that authorize by user id without
-- passing through the account-aware workspace helpers.
BEGIN;

ALTER POLICY documentos_legacy_delete ON storage.objects
  USING (
    bucket_id = 'documentos'
    AND cardinality(storage.foldername(name)) = 2
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND private.fkt_account_is_approved()
  );

ALTER POLICY documentos_legacy_insert ON storage.objects
  WITH CHECK (
    bucket_id = 'documentos'
    AND cardinality(storage.foldername(name)) = 2
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND private.fkt_account_is_approved()
  );

ALTER POLICY documentos_legacy_select ON storage.objects
  USING (
    bucket_id = 'documentos'
    AND cardinality(storage.foldername(name)) = 2
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND private.fkt_account_is_approved()
  );

ALTER POLICY documentos_legacy_update ON storage.objects
  USING (
    bucket_id = 'documentos'
    AND cardinality(storage.foldername(name)) = 2
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND private.fkt_account_is_approved()
  )
  WITH CHECK (
    bucket_id = 'documentos'
    AND cardinality(storage.foldername(name)) = 2
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND private.fkt_account_is_approved()
  );

ALTER POLICY fkt_support_files_insert ON storage.objects
  WITH CHECK (
    bucket_id = 'fkt-support-attachments'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND EXISTS (
      SELECT 1
      FROM public.fkt_support_tickets ticket
      WHERE ticket.id::text = (storage.foldername(objects.name))[2]
        AND ticket.created_by = (SELECT auth.uid())
    )
    AND private.fkt_account_is_approved()
  );

ALTER POLICY fkt_support_files_read ON storage.objects
  USING (
    bucket_id = 'fkt-support-attachments'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR private.is_fkt_global_admin()
    )
    AND private.fkt_account_is_approved()
  );

COMMIT;

-- Permit evidence uploads only by the assigned auditor while an audit is editable.
-- Object path: <actor>/<inspect-org>/<establishment>/audit/<audit-id>/<file-name>
-- The metadata row is created separately through inspect_register_audit_evidence().
CREATE POLICY inspect_evidencias_audit_insert
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'inspect-evidencias'
  AND cardinality(storage.foldername(name)) = 5
  AND (storage.foldername(name))[1] = (select auth.uid())::text
  AND (storage.foldername(name))[4] = 'audit'
  AND private.inspect_can_upload_audit_evidence(
    (storage.foldername(name))[5]::uuid
  )
  AND EXISTS (
    SELECT 1
    FROM public.inspect_audits a
    WHERE a.id = (storage.foldername(name))[5]::uuid
      AND a.inspect_organisation_id = (storage.foldername(name))[2]::uuid
      AND a.establishment_id = (storage.foldername(name))[3]::uuid
  )
);

-- Allow the uploader to clean up an unregistered object after a failed metadata RPC.
-- Linked evidence is never deletable through this policy.
CREATE POLICY inspect_evidencias_audit_delete_orphan
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'inspect-evidencias'
  AND cardinality(storage.foldername(name)) = 5
  AND (storage.foldername(name))[1] = (select auth.uid())::text
  AND (storage.foldername(name))[4] = 'audit'
  AND NOT EXISTS (
    SELECT 1
    FROM public.inspect_audit_evidence e
    WHERE e.storage_path = objects.name
  )
);

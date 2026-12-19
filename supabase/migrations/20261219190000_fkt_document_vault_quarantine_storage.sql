BEGIN;

-- Dedicated private quarantine. Browser roles are explicitly denied even if a
-- future permissive Storage policy is added elsewhere.
INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'fkt-vault-quarantine',
  'fkt-vault-quarantine',
  false,
  26214400,
  ARRAY[
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
    'text/plain',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ]::text[]
)
ON CONFLICT (id) DO UPDATE
SET name = EXCLUDED.name,
    public = false,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- RESTRICTIVE means this deny rule is ANDed with every permissive policy.
-- Only trusted server-side code using service_role can access quarantine bytes.
DROP POLICY IF EXISTS fkt_vault_quarantine_deny_client_access ON storage.objects;
CREATE POLICY fkt_vault_quarantine_deny_client_access
ON storage.objects
AS RESTRICTIVE
FOR ALL
TO anon, authenticated
USING (bucket_id <> 'fkt-vault-quarantine')
WITH CHECK (bucket_id <> 'fkt-vault-quarantine');

COMMENT ON POLICY fkt_vault_quarantine_deny_client_access ON storage.objects IS
  'FKT Cofre: denies all direct browser-role access to quarantine objects, independently of permissive Storage policies. Server-side service access only.';

COMMIT;

-- FKT Cofre quarantine Storage boundary: private bucket and browser-role deny.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

SELECT plan(5);

SELECT ok(
  EXISTS (
    SELECT 1 FROM storage.buckets
    WHERE id = 'fkt-vault-quarantine'
      AND name = 'fkt-vault-quarantine'
      AND public = false
  ),
  'Quarantine bucket exists and is private'
);

SELECT is(
  (SELECT file_size_limit::bigint FROM storage.buckets WHERE id = 'fkt-vault-quarantine'),
  26214400::bigint,
  'Quarantine bucket enforces the approved 25 MiB technical ceiling'
);

SELECT ok(
  (SELECT allowed_mime_types @> ARRAY[
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
    'text/plain',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ]::text[]
  FROM storage.buckets WHERE id = 'fkt-vault-quarantine'),
  'Quarantine bucket allowlist contains only the approved MIME families'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_policy p
    JOIN pg_class c ON c.oid = p.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'storage'
      AND c.relname = 'objects'
      AND p.polname = 'fkt_vault_quarantine_deny_client_access'
      AND NOT p.polpermissive
      AND p.polcmd = '*'
      AND 'anon'::regrole::oid = ANY (p.polroles)
      AND 'authenticated'::regrole::oid = ANY (p.polroles)
  ),
  'A restrictive all-operations deny policy covers anon and authenticated'
);

SELECT ok(
  position('fkt-vault-quarantine' IN (
    SELECT pg_get_expr(p.polqual, p.polrelid)
    FROM pg_policy p
    JOIN pg_class c ON c.oid = p.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'storage'
      AND c.relname = 'objects'
      AND p.polname = 'fkt_vault_quarantine_deny_client_access'
  )) > 0
  AND position('fkt-vault-quarantine' IN (
    SELECT pg_get_expr(p.polwithcheck, p.polrelid)
    FROM pg_policy p
    JOIN pg_class c ON c.oid = p.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'storage'
      AND c.relname = 'objects'
      AND p.polname = 'fkt_vault_quarantine_deny_client_access'
  )) > 0,
  'The restrictive policy blocks both reads/deletes and writes to quarantine'
);

SELECT * FROM finish();

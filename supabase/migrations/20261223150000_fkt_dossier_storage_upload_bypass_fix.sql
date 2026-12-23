-- The dossier quarantine must be the only path that inserts file objects
-- into the personal documentos bucket. The historical permissive policy
-- would otherwise OR with the deny policy and bypass the scanner.
BEGIN;

DROP POLICY IF EXISTS documentos_legacy_insert ON storage.objects;

COMMIT;

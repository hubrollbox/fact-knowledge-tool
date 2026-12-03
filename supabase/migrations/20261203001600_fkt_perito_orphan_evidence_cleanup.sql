-- FKT Perito: allow safe cleanup of uploaded objects that were never registered.
BEGIN;

DROP POLICY IF EXISTS "FKT Perito evidence cleanup" ON storage.objects;
CREATE POLICY "FKT Perito evidence cleanup"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'fkt-perito-evidence'
  AND CASE
    WHEN split_part(name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      AND split_part(name, '/', 2) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      AND split_part(name, '/', 3) ~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,180}$'
      AND split_part(name, '/', 4) = ''
    THEN private.workspace_can_write(split_part(name, '/', 1)::uuid)
      AND EXISTS (
        SELECT 1 FROM public.workspace_modules wm
        WHERE wm.workspace_id = split_part(name, '/', 1)::uuid
          AND wm.module_slug = 'perito' AND wm.is_active = true
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.perito_evidence e
        WHERE e.workspace_id = split_part(name, '/', 1)::uuid
          AND e.observation_id = split_part(name, '/', 2)::uuid
          AND e.storage_bucket = bucket_id
          AND e.storage_path = name
      )
    ELSE false
  END
);

COMMENT ON POLICY "FKT Perito evidence cleanup" ON storage.objects IS
  'Permite ao membro com escrita remover apenas uploads ainda não registados como evidência; ficheiros associados são imutáveis nesta via.';

COMMIT;

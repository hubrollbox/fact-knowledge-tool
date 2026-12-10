-- FKT Perito: allow assigned Field users to clean up only unregistered uploads.
-- Registered evidence remains immutable through this policy.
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
    THEN (
      private.workspace_can_write(split_part(name, '/', 1)::uuid)
      OR private.perito_user_can_read_observation(
        split_part(name, '/', 2)::uuid,
        split_part(name, '/', 1)::uuid
      )
    )
      AND private.workspace_module_is_active(split_part(name, '/', 1)::uuid, 'perito')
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
  'Permite a membros com escrita ou técnicos atribuídos remover apenas uploads Perito ainda não registados; evidências registadas permanecem imutáveis.';

COMMIT;

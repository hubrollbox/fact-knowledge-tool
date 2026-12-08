-- Require active Perito module for evidence metadata and private object reads.
BEGIN;

DROP POLICY IF EXISTS perito_evidence_workspace_select ON public.perito_evidence;
CREATE POLICY perito_evidence_workspace_select
ON public.perito_evidence
FOR SELECT TO authenticated
USING (
  private.workspace_can_read(workspace_id)
  AND private.workspace_module_is_active(workspace_id, 'perito')
);

DROP POLICY IF EXISTS "FKT Perito evidence read" ON storage.objects;
CREATE POLICY "FKT Perito evidence read"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'fkt-perito-evidence'
  AND CASE
    WHEN split_part(name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      AND split_part(name, '/', 2) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      AND split_part(name, '/', 3) ~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,180}$'
      AND split_part(name, '/', 4) = ''
    THEN private.workspace_can_read(split_part(name, '/', 1)::uuid)
      AND private.workspace_module_is_active(split_part(name, '/', 1)::uuid, 'perito')
      AND EXISTS (
        SELECT 1 FROM public.perito_evidence e
        WHERE e.workspace_id = split_part(name, '/', 1)::uuid
          AND e.observation_id = split_part(name, '/', 2)::uuid
          AND e.storage_bucket = bucket_id
          AND e.storage_path = name
      )
    ELSE false
  END
);

COMMENT ON POLICY perito_evidence_workspace_select ON public.perito_evidence IS
  'Perito evidence metadata is readable only by workspace members while the Perito module is active.';
COMMENT ON POLICY "FKT Perito evidence read" ON storage.objects IS
  'Perito evidence objects require workspace read access, active Perito module and a matching registered evidence record.';

COMMIT;

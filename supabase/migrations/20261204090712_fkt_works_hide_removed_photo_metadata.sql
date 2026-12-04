-- FKT Works: enforce logical photo-removal visibility at table and Storage boundaries.
-- Removed photo metadata and binary objects must not be readable by workspace roles.
-- Audit metadata remains separate; this migration does not purge the stored object.

BEGIN;

DROP POLICY IF EXISTS obras_fotos_select ON public.obras_fotos;

CREATE POLICY obras_fotos_select
  ON public.obras_fotos
  FOR SELECT
  TO authenticated
  USING (
    removed_at IS NULL
    AND private.obras_can_read(workspace_id)
  );

-- Match the Storage object to its authoritative metadata row. The metadata
-- table's RLS policy independently excludes removed photos. Avoid parsing
-- folder names as UUIDs: malformed object names must evaluate to no match,
-- not raise a cast exception.
DROP POLICY IF EXISTS obras_fotos_storage_select ON storage.objects;

CREATE POLICY obras_fotos_storage_select
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'obras-fotos'
    AND EXISTS (
      SELECT 1
      FROM public.obras_fotos AS f
      WHERE f.storage_path = storage.objects.name
        AND f.removed_at IS NULL
        AND private.obras_can_read(f.workspace_id)
    )
  );

COMMIT;

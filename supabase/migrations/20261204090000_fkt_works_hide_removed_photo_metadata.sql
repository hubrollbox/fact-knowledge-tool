-- FKT Works: enforce logical photo-removal visibility at the table boundary.
-- Removed photo metadata must not be readable by any workspace role.
-- Audit metadata remains available only through the dedicated history surface.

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

COMMIT;

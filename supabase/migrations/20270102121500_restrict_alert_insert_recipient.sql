BEGIN;

-- Authenticated workspace members may create only personal alerts.
-- Automated module alerts are emitted by trusted SECURITY DEFINER functions.
DROP POLICY IF EXISTS alertas_insert ON public.alertas;
CREATE POLICY alertas_insert
  ON public.alertas FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND private.workspace_can_write(workspace_id)
  );

COMMIT;

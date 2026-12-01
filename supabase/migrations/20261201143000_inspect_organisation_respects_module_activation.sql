-- Inspect is an independently activatable module in the shared Core workspace.
-- The workspace's legacy primary `modulo` value must not block an owner from
-- creating the Inspect organisation when Inspect is explicitly active in
-- `workspace_modules` (e.g. the shared Works + Inspect pilot workspace).
--
-- Preserve legacy Inspect workspaces created before workspace_modules was
-- populated. Once an Inspect module row exists, its is_active value is the
-- authoritative gate: an explicitly inactive module must never fall back to
-- the legacy workspaces.modulo value.

DROP POLICY IF EXISTS inspect_organisations_insert ON public.inspect_organisations;

CREATE POLICY inspect_organisations_insert
ON public.inspect_organisations
FOR INSERT
TO authenticated
WITH CHECK (
  private.workspace_is_owner(workspace_id)
  AND EXISTS (
    SELECT 1
    FROM public.workspaces w
    WHERE w.id = inspect_organisations.workspace_id
      AND (
        EXISTS (
          SELECT 1
          FROM public.workspace_modules wm
          WHERE wm.workspace_id = w.id
            AND wm.module_slug = 'inspect'
            AND wm.is_active = true
        )
        OR (
          w.modulo = 'inspect'
          AND NOT EXISTS (
            SELECT 1
            FROM public.workspace_modules wm
            WHERE wm.workspace_id = w.id
              AND wm.module_slug = 'inspect'
          )
        )
      )
  )
);

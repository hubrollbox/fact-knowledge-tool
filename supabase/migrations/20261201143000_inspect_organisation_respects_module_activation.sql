-- Inspect is an independently activatable module in the shared Core workspace.
-- The workspace's legacy primary `modulo` value must not block an owner from
-- creating the Inspect organisation when Inspect is explicitly active in
-- `workspace_modules` (e.g. the shared Works + Inspect pilot workspace).

DROP POLICY IF EXISTS inspect_organisations_insert ON public.inspect_organisations;

CREATE POLICY inspect_organisations_insert
ON public.inspect_organisations
FOR INSERT
TO authenticated
WITH CHECK (
  private.workspace_is_owner(workspace_id)
  AND EXISTS (
    SELECT 1
    FROM public.workspace_modules wm
    WHERE wm.workspace_id = inspect_organisations.workspace_id
      AND wm.module_slug = 'inspect'
      AND wm.is_active = true
  )
);

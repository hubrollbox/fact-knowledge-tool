-- Workspace configuration and module activation belong to the customer Owner.
-- Editors may perform operational writes, but cannot change workspace settings,
-- module entitlements or activation state through direct table access.
BEGIN;

CREATE OR REPLACE FUNCTION private.can_manage_workspace_module(
  _workspace_id uuid,
  _module_slug text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT COALESCE(
    private.workspace_is_owner(_workspace_id)
    AND (
      _module_slug IN ('obras', 'core')
      OR (
        _module_slug IN ('juridico', 'canil', 'dev', 'inspect')
        AND COALESCE(auth.jwt() -> 'app_metadata' ->> 'fkt_demo', 'false') = 'true'
        AND auth.jwt() -> 'app_metadata' ->> 'fkt_demo_workspace_id' = _workspace_id::text
      )
    ),
    false
  );
$function$;

DROP POLICY IF EXISTS workspaces_update_owner ON public.workspaces;
CREATE POLICY workspaces_update_owner
  ON public.workspaces FOR UPDATE TO authenticated
  USING (private.workspace_is_owner(id))
  WITH CHECK (
    private.workspace_is_owner(id)
    AND user_id = private.workspace_owner_id(id)
  );

DROP POLICY IF EXISTS workspace_modules_insert_owner ON public.workspace_modules;
CREATE POLICY workspace_modules_insert_owner
  ON public.workspace_modules FOR INSERT TO authenticated
  WITH CHECK (
    private.workspace_is_owner(workspace_id)
    AND private.can_manage_workspace_module(workspace_id, module_slug)
  );

DROP POLICY IF EXISTS workspace_modules_update_owner ON public.workspace_modules;
CREATE POLICY workspace_modules_update_owner
  ON public.workspace_modules FOR UPDATE TO authenticated
  USING (
    private.workspace_is_owner(workspace_id)
    AND private.can_manage_workspace_module(workspace_id, module_slug)
  )
  WITH CHECK (
    private.workspace_is_owner(workspace_id)
    AND private.can_manage_workspace_module(workspace_id, module_slug)
  );

COMMIT;

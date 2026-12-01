-- Restrict module activation to Works for ordinary workspaces.
-- Demo-only preview modules require trusted app_metadata and the exact Demo workspace.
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
  SELECT
    _module_slug = 'obras'
    OR (
      _module_slug IN ('juridico', 'canil', 'dev', 'inspect')
      AND COALESCE(auth.jwt() -> 'app_metadata' ->> 'fkt_demo', 'false') = 'true'
      AND auth.jwt() -> 'app_metadata' ->> 'fkt_demo_workspace_id' = _workspace_id::text
    );
$function$;

REVOKE ALL ON FUNCTION private.can_manage_workspace_module(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.can_manage_workspace_module(uuid, text) TO authenticated;

DROP POLICY IF EXISTS workspace_modules_insert_owner ON public.workspace_modules;
CREATE POLICY workspace_modules_insert_owner
  ON public.workspace_modules
  FOR INSERT TO authenticated
  WITH CHECK (
    private.workspace_can_write(workspace_id)
    AND private.can_manage_workspace_module(workspace_id, module_slug)
  );

DROP POLICY IF EXISTS workspace_modules_update_owner ON public.workspace_modules;
CREATE POLICY workspace_modules_update_owner
  ON public.workspace_modules
  FOR UPDATE TO authenticated
  USING (
    private.workspace_can_write(workspace_id)
    AND private.can_manage_workspace_module(workspace_id, module_slug)
  )
  WITH CHECK (
    private.workspace_can_write(workspace_id)
    AND private.can_manage_workspace_module(workspace_id, module_slug)
  );

DROP POLICY IF EXISTS workspace_modules_delete_owner ON public.workspace_modules;
CREATE POLICY workspace_modules_delete_owner
  ON public.workspace_modules
  FOR DELETE TO authenticated
  USING (
    private.workspace_is_owner(workspace_id)
    AND private.can_manage_workspace_module(workspace_id, module_slug)
  );

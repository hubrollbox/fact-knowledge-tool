-- Restrict operational module activation to the audited Global Admin RPC.
-- Workspace members may select modules already active for their workspace.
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
  SELECT
    (
      _module_slug = 'core'
      AND private.workspace_can_write(_workspace_id)
    )
    OR (
      _module_slug IN ('juridico', 'canil', 'dev', 'inspect')
      AND COALESCE(auth.jwt() -> 'app_metadata' ->> 'fkt_demo', 'false') = 'true'
      AND auth.jwt() -> 'app_metadata' ->> 'fkt_demo_workspace_id' = _workspace_id::text
    );
$function$;

REVOKE ALL ON FUNCTION private.can_manage_workspace_module(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.can_manage_workspace_module(uuid, text) TO authenticated;

-- Selection is not activation. The module must already be active before a
-- member (including a viewer) can set it as their personal preference.
CREATE OR REPLACE FUNCTION public.select_workspace_module(
  _workspace_id uuid,
  _module_slug text
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public, auth, private
AS $function$
DECLARE
  _user_id uuid := auth.uid();
  _is_active boolean := false;
BEGIN
  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000';
  END IF;

  IF NOT private.workspace_can_read(_workspace_id) THEN
    RAISE EXCEPTION 'Workspace access denied' USING ERRCODE = '42501';
  END IF;

  SELECT wm.is_active
    INTO _is_active
  FROM public.workspace_modules wm
  WHERE wm.workspace_id = _workspace_id
    AND wm.module_slug = _module_slug;

  IF NOT COALESCE(_is_active, false) THEN
    RAISE EXCEPTION 'Module is not active for this workspace'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.user_workspace_preferences (
    workspace_id, user_id, active_module_slug
  ) VALUES (_workspace_id, _user_id, _module_slug)
  ON CONFLICT (workspace_id, user_id)
  DO UPDATE SET active_module_slug = EXCLUDED.active_module_slug,
                updated_at = now();
END;
$function$;

-- Keep RLS as a second boundary even if table privileges are changed later.
DROP POLICY IF EXISTS workspace_modules_insert_owner ON public.workspace_modules;
CREATE POLICY workspace_modules_insert_owner
  ON public.workspace_modules FOR INSERT TO authenticated
  WITH CHECK (
    private.workspace_can_write(workspace_id)
    AND private.can_manage_workspace_module(workspace_id, module_slug)
  );

DROP POLICY IF EXISTS workspace_modules_update_owner ON public.workspace_modules;
CREATE POLICY workspace_modules_update_owner
  ON public.workspace_modules FOR UPDATE TO authenticated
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
  ON public.workspace_modules FOR DELETE TO authenticated
  USING (
    private.workspace_is_owner(workspace_id)
    AND private.can_manage_workspace_module(workspace_id, module_slug)
  );

-- Members may create Core through the existing workspace-creation RPC, but
-- cannot mutate module activation rows directly. The audited SECURITY DEFINER
-- Global Admin RPC remains able to activate pilot modules.
REVOKE UPDATE, DELETE ON public.workspace_modules FROM authenticated;

COMMIT;

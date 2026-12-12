BEGIN;

-- A module choice is a personal workspace preference, not an activation.
-- Access remains exclusively determined by active rows in workspace_modules
-- and the existing server-side authorization checks on module routes/data.
CREATE OR REPLACE FUNCTION public.select_workspace_module(
  _workspace_id uuid,
  _module_slug text
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  _user_id uuid := auth.uid();
BEGIN
  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000';
  END IF;

  IF NOT COALESCE(private.workspace_can_read(_workspace_id), false) THEN
    RAISE EXCEPTION 'Workspace access denied' USING ERRCODE = '42501';
  END IF;

  IF _module_slug IS NULL OR _module_slug NOT IN (
    'core', 'obras', 'inspect', 'perito', 'juridico', 'canil', 'compliance'
  ) THEN
    RAISE EXCEPTION 'Módulo inválido ou retirado' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.user_workspace_preferences (
    workspace_id, user_id, active_module_slug
  )
  VALUES (_workspace_id, _user_id, _module_slug)
  ON CONFLICT (workspace_id, user_id)
  DO UPDATE SET
    active_module_slug = EXCLUDED.active_module_slug,
    updated_at = clock_timestamp();
END;
$function$;

REVOKE ALL ON FUNCTION public.select_workspace_module(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.select_workspace_module(uuid, text) TO authenticated;

COMMENT ON FUNCTION public.select_workspace_module(uuid, text) IS
  'Stores a member preference for a valid module. Does not activate the module or grant access; access is determined by workspace_modules and module-specific authorization.';

COMMIT;

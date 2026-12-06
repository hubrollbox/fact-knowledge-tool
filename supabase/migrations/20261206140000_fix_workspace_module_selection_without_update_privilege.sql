BEGIN;

-- Selecting a module is a personal preference update, not a row mutation on
-- workspace_modules. Avoid SELECT ... FOR SHARE because PostgreSQL requires
-- UPDATE privilege for row-locking, which authenticated members must not have.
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

  PERFORM 1
  FROM public.workspace_modules wm
  WHERE wm.workspace_id = _workspace_id
    AND wm.module_slug = _module_slug
    AND wm.is_active;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'O módulo não está activo neste workspace; a selecção não concede acesso'
      USING ERRCODE = '42501';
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
  'Selects an already-active module for the current authorized workspace member without requiring write privileges on workspace_modules.';

COMMIT;

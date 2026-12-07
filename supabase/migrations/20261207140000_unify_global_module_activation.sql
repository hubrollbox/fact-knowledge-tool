-- Unify the Global Admin activation flow across all pilot modules.
-- Activation remains restricted to the platform Global Admin; the audit note is optional for every module.
BEGIN;
CREATE OR REPLACE FUNCTION private.fkt_global_admin_activate_module(
  _workspace_id uuid,
  _module_slug text,
  _note text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := auth.uid();
  _was_active boolean := false;
BEGIN
  IF _actor IS NULL OR NOT private.is_fkt_global_admin() THEN
    RAISE EXCEPTION 'Acesso reservado ao Administrador Global'
      USING ERRCODE = '42501';
  END IF;
  IF _module_slug IS NULL OR _module_slug NOT IN ('obras', 'inspect', 'perito', 'juridico', 'canil') THEN
    RAISE EXCEPTION 'Módulo não disponível para activação de piloto'
      USING ERRCODE = '22023';
  END IF;
  PERFORM 1 FROM public.workspaces w WHERE w.id = _workspace_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Workspace inexistente' USING ERRCODE = 'P0002';
  END IF;
  SELECT wm.is_active INTO _was_active
  FROM public.workspace_modules wm
  WHERE wm.workspace_id = _workspace_id AND wm.module_slug = _module_slug
  FOR UPDATE;
  IF COALESCE(_was_active, false) THEN
    RAISE EXCEPTION 'O módulo já está activo neste workspace' USING ERRCODE = '23505';
  END IF;
  INSERT INTO public.workspace_modules (workspace_id, module_slug, is_active, activated_at, activated_by)
  VALUES (_workspace_id, _module_slug, true, clock_timestamp(), _actor)
  ON CONFLICT (workspace_id, module_slug) DO UPDATE SET
    is_active = true, activated_at = clock_timestamp(),
    activated_by = EXCLUDED.activated_by, updated_at = clock_timestamp();
  INSERT INTO public.workspace_module_onboarding
    (workspace_id, module_slug, status, current_step, started_at, updated_at)
  VALUES (_workspace_id, _module_slug, 'in_progress', 'first_record', clock_timestamp(), clock_timestamp())
  ON CONFLICT (workspace_id, module_slug) DO NOTHING;
  INSERT INTO public.fkt_global_admin_module_audit
    (workspace_id, module_slug, action, actor_user_id, note)
  VALUES (_workspace_id, _module_slug, 'activated', _actor, NULLIF(btrim(_note), ''));
END;
$function$;
REVOKE ALL ON FUNCTION private.fkt_global_admin_activate_module(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.fkt_global_admin_activate_module(uuid, text, text) TO authenticated;
COMMIT;

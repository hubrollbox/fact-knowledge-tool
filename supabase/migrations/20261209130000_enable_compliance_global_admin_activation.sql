BEGIN;

-- Enable FKT Compliance for Global Admin pilot/test activation.
-- The public catalogue remains closed; activation is manual and audited.
ALTER TABLE public.workspaces
  DROP CONSTRAINT IF EXISTS workspaces_modulo_check;
ALTER TABLE public.workspaces
  ADD CONSTRAINT workspaces_modulo_check
  CHECK (modulo IN ('core', 'juridico', 'canil', 'dev', 'obras', 'inspect', 'perito', 'compliance'));

ALTER TABLE public.workspace_modules
  DROP CONSTRAINT IF EXISTS workspace_modules_slug_check;
ALTER TABLE public.workspace_modules
  ADD CONSTRAINT workspace_modules_slug_check
  CHECK (module_slug IN ('core', 'juridico', 'canil', 'dev', 'obras', 'inspect', 'perito', 'compliance'));

ALTER TABLE public.fkt_global_admin_module_audit
  DROP CONSTRAINT IF EXISTS fkt_global_admin_module_audit_module_slug_check;
ALTER TABLE public.fkt_global_admin_module_audit
  ADD CONSTRAINT fkt_global_admin_module_audit_module_slug_check
  CHECK (module_slug IN ('obras', 'inspect', 'perito', 'juridico', 'canil', 'compliance'));

-- FKT Global Admin: generic, audited activation for operational pilot modules.
-- Core is created automatically; Dev is retired; Compliance is available only for controlled pilots.
CREATE OR REPLACE FUNCTION private.fkt_global_admin_module_workspaces(_module_slug text)
RETURNS TABLE (
  workspace_id uuid,
  workspace_name text,
  owner_email text,
  module_active boolean,
  activated_at timestamptz,
  activated_by_email text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT private.is_fkt_global_admin() THEN
    RAISE EXCEPTION 'Acesso reservado ao Administrador Global'
      USING ERRCODE = '42501';
  END IF;

  IF _module_slug IS NULL OR _module_slug NOT IN ('obras', 'inspect', 'perito', 'juridico', 'canil', 'compliance') THEN
    RAISE EXCEPTION 'Módulo não disponível para activação de piloto'
      USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  SELECT
    w.id,
    w.name::text,
    owner.email::text,
    COALESCE(wm.is_active, false),
    wm.activated_at,
    activator.email::text
  FROM public.workspaces w
  LEFT JOIN public.workspace_modules wm
    ON wm.workspace_id = w.id AND wm.module_slug = _module_slug
  LEFT JOIN auth.users owner ON owner.id = w.user_id
  LEFT JOIN auth.users activator ON activator.id = wm.activated_by
  ORDER BY w.created_at DESC;
END;
$function$;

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

  IF _module_slug NOT IN ('obras', 'inspect', 'perito', 'juridico', 'canil', 'compliance') THEN
    RAISE EXCEPTION 'Módulo não disponível para activação de piloto'
      USING ERRCODE = '22023';
  END IF;

  -- Serialize activations for this workspace, including when the module row does not exist yet.
  PERFORM 1 FROM public.workspaces w WHERE w.id = _workspace_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Workspace inexistente'
      USING ERRCODE = 'P0002';
  END IF;

  SELECT wm.is_active INTO _was_active
  FROM public.workspace_modules wm
  WHERE wm.workspace_id = _workspace_id
    AND wm.module_slug = _module_slug
  FOR UPDATE;

  IF COALESCE(_was_active, false) THEN
    RAISE EXCEPTION 'O módulo já está activo neste workspace'
      USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.workspace_modules (
    workspace_id, module_slug, is_active, activated_at, activated_by
  ) VALUES (
    _workspace_id, _module_slug, true, clock_timestamp(), _actor
  )
  ON CONFLICT (workspace_id, module_slug)
  DO UPDATE SET
    is_active = true,
    activated_at = clock_timestamp(),
    activated_by = EXCLUDED.activated_by,
    updated_at = clock_timestamp();

  INSERT INTO public.workspace_module_onboarding (
    workspace_id, module_slug, status, current_step, started_at, updated_at
  ) VALUES (
    _workspace_id, _module_slug, 'in_progress', 'first_record', clock_timestamp(), clock_timestamp()
  )
  ON CONFLICT (workspace_id, module_slug) DO NOTHING;

  INSERT INTO public.fkt_global_admin_module_audit (
    workspace_id, module_slug, action, actor_user_id, note
  ) VALUES (
    _workspace_id, _module_slug, 'activated', _actor, nullif(btrim(_note), '')
  );
END;
$function$;

REVOKE ALL ON FUNCTION private.fkt_global_admin_module_workspaces(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.fkt_global_admin_activate_module(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.fkt_global_admin_module_workspaces(text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.fkt_global_admin_activate_module(uuid, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.fkt_global_admin_module_workspaces(_module_slug text)
RETURNS TABLE (
  workspace_id uuid,
  workspace_name text,
  owner_email text,
  module_active boolean,
  activated_at timestamptz,
  activated_by_email text
)
LANGUAGE sql
STABLE
SET search_path = ''
AS $function$
  SELECT * FROM private.fkt_global_admin_module_workspaces(_module_slug);
$function$;

CREATE OR REPLACE FUNCTION public.fkt_global_admin_activate_module(
  _workspace_id uuid,
  _module_slug text,
  _note text DEFAULT NULL
)
RETURNS void
LANGUAGE sql
SET search_path = ''
AS $function$
  SELECT private.fkt_global_admin_activate_module(_workspace_id, _module_slug, _note);
$function$;

REVOKE ALL ON FUNCTION public.fkt_global_admin_module_workspaces(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fkt_global_admin_activate_module(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_global_admin_module_workspaces(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_global_admin_activate_module(uuid, text, text) TO authenticated;

-- Activation remains restricted to the platform Global Admin; the audit note is optional for every module.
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
  IF _module_slug IS NULL OR _module_slug NOT IN ('obras', 'inspect', 'perito', 'juridico', 'canil', 'compliance') THEN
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

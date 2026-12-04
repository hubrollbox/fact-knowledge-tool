-- FKT Global Admin: generic, audited manual activation for demo/pilot modules.
-- Candidate migration only; do not apply remotely before ledger reconciliation and approval.
BEGIN;

ALTER TABLE public.fkt_global_admin_module_audit
  DROP CONSTRAINT IF EXISTS fkt_global_admin_module_audit_module_slug_check;
ALTER TABLE public.fkt_global_admin_module_audit
  ADD CONSTRAINT fkt_global_admin_module_audit_module_slug_check
  CHECK (module_slug IN ('obras', 'inspect', 'perito', 'juridico', 'canil'));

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
  _actor uuid := (SELECT auth.uid());
  _workspace_exists boolean;
  _was_active boolean := false;
BEGIN
  IF _actor IS NULL OR NOT private.is_fkt_global_admin() THEN
    RAISE EXCEPTION 'Acesso reservado ao Administrador Global'
      USING ERRCODE = '42501';
  END IF;

  IF _module_slug IS NULL OR _module_slug NOT IN ('obras', 'inspect', 'perito', 'juridico', 'canil') THEN
    RAISE EXCEPTION 'Módulo não elegível para activação manual'
      USING ERRCODE = '22023';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.workspaces w WHERE w.id = _workspace_id
  ) INTO _workspace_exists;

  IF NOT _workspace_exists THEN
    RAISE EXCEPTION 'Workspace inexistente'
      USING ERRCODE = 'P0002';
  END IF;

  SELECT wm.is_active INTO _was_active
  FROM public.workspace_modules wm
  WHERE wm.workspace_id = _workspace_id
    AND wm.module_slug = _module_slug
  FOR UPDATE;

  IF coalesce(_was_active, false) THEN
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

  IF _module_slug IS NULL OR _module_slug NOT IN ('obras', 'inspect', 'perito', 'juridico', 'canil') THEN
    RAISE EXCEPTION 'Módulo não elegível para activação manual'
      USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  SELECT
    w.id,
    w.name::text,
    owner.email::text,
    coalesce(wm.is_active, false),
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

REVOKE ALL ON FUNCTION private.fkt_global_admin_activate_module(uuid, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.fkt_global_admin_module_workspaces(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.fkt_global_admin_activate_module(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.fkt_global_admin_module_workspaces(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.fkt_global_admin_activate_module(
  _workspace_id uuid,
  _module_slug text,
  _note text DEFAULT NULL
)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.fkt_global_admin_activate_module(_workspace_id, _module_slug, _note);
$function$;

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
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT * FROM private.fkt_global_admin_module_workspaces(_module_slug);
$function$;

REVOKE ALL ON FUNCTION public.fkt_global_admin_activate_module(uuid, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fkt_global_admin_module_workspaces(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_global_admin_activate_module(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_global_admin_module_workspaces(text) TO authenticated;

COMMENT ON FUNCTION public.fkt_global_admin_activate_module(uuid, text, text) IS
  'Activa um módulo para demonstração, piloto ou teste; exclusivo do Administrador Global e auditado.';
COMMENT ON FUNCTION public.fkt_global_admin_module_workspaces(text) IS
  'Lista workspaces e estado de activação do módulo indicado; exclusivo do Administrador Global.';

COMMIT;

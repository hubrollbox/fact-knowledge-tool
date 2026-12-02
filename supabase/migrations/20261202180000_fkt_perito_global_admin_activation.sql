-- FKT Perito phase 6: activation reserved to the Global Administrator.
BEGIN;

ALTER TABLE public.workspace_modules
  DROP CONSTRAINT IF EXISTS workspace_modules_slug_check;

ALTER TABLE public.workspace_modules
  ADD CONSTRAINT workspace_modules_slug_check
  CHECK (module_slug IN ('juridico', 'canil', 'dev', 'obras', 'inspect', 'perito'));

CREATE TABLE public.fkt_global_admin_module_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  module_slug text NOT NULL CHECK (module_slug = 'perito'),
  action text NOT NULL CHECK (action = 'activated'),
  actor_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  note text
);

CREATE INDEX fkt_global_admin_module_audit_workspace_idx
  ON public.fkt_global_admin_module_audit (workspace_id, created_at DESC);

ALTER TABLE public.fkt_global_admin_module_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.fkt_global_admin_module_audit FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.fkt_global_admin_module_audit TO authenticated;
GRANT ALL ON public.fkt_global_admin_module_audit TO service_role;

CREATE POLICY fkt_global_admin_module_audit_read
  ON public.fkt_global_admin_module_audit
  FOR SELECT TO authenticated
  USING (private.is_fkt_global_admin());

CREATE OR REPLACE FUNCTION private.fkt_global_admin_activate_perito(_workspace_id uuid, _note text DEFAULT NULL)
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
    AND wm.module_slug = 'perito'
  FOR UPDATE;

  IF coalesce(_was_active, false) THEN
    RAISE EXCEPTION 'O FKT Perito já está activo neste workspace'
      USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.workspace_modules (
    workspace_id, module_slug, is_active, activated_at, activated_by
  ) VALUES (
    _workspace_id, 'perito', true, clock_timestamp(), _actor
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
    _workspace_id, 'perito', 'in_progress', 'first_record', clock_timestamp(), clock_timestamp()
  )
  ON CONFLICT (workspace_id, module_slug) DO NOTHING;

  INSERT INTO public.fkt_global_admin_module_audit (
    workspace_id, module_slug, action, actor_user_id, note
  ) VALUES (
    _workspace_id, 'perito', 'activated', _actor, nullif(btrim(_note), '')
  );
END;
$function$;

CREATE OR REPLACE FUNCTION private.fkt_global_admin_perito_workspaces()
RETURNS TABLE (
  workspace_id uuid,
  workspace_name text,
  owner_email text,
  perito_active boolean,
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
    ON wm.workspace_id = w.id AND wm.module_slug = 'perito'
  LEFT JOIN auth.users owner ON owner.id = w.user_id
  LEFT JOIN auth.users activator ON activator.id = wm.activated_by
  ORDER BY w.created_at DESC;
END;
$function$;

REVOKE ALL ON FUNCTION private.fkt_global_admin_activate_perito(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.fkt_global_admin_perito_workspaces() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.fkt_global_admin_activate_perito(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.fkt_global_admin_perito_workspaces() TO authenticated;

CREATE OR REPLACE FUNCTION public.fkt_global_admin_activate_perito(_workspace_id uuid, _note text DEFAULT NULL)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.fkt_global_admin_activate_perito(_workspace_id, _note);
$function$;

CREATE OR REPLACE FUNCTION public.fkt_global_admin_perito_workspaces()
RETURNS TABLE (
  workspace_id uuid,
  workspace_name text,
  owner_email text,
  perito_active boolean,
  activated_at timestamptz,
  activated_by_email text
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT * FROM private.fkt_global_admin_perito_workspaces();
$function$;

REVOKE ALL ON FUNCTION public.fkt_global_admin_activate_perito(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fkt_global_admin_perito_workspaces() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_global_admin_activate_perito(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_global_admin_perito_workspaces() TO authenticated;

COMMENT ON FUNCTION public.fkt_global_admin_activate_perito(uuid, text) IS
  'Activa FKT Perito num workspace; operação exclusiva do Administrador Global e auditada.';
COMMENT ON FUNCTION public.fkt_global_admin_perito_workspaces() IS
  'Lista workspaces e estado de activação do FKT Perito; exclusivo do Administrador Global.';

COMMIT;

-- FKT Core: create a free Core workspace without activating a paid module.
-- Candidate migration for local/CI review only. Do not apply to production before
-- the Supabase migration ledger is fully reconciled and deployment is authorised.
BEGIN;

ALTER TABLE public.workspaces
  DROP CONSTRAINT IF EXISTS workspaces_modulo_check;
ALTER TABLE public.workspaces
  ADD CONSTRAINT workspaces_modulo_check
  CHECK (modulo IN ('core', 'juridico', 'canil', 'dev', 'obras', 'inspect', 'perito'));

ALTER TABLE public.workspace_modules
  DROP CONSTRAINT IF EXISTS workspace_modules_slug_check;
ALTER TABLE public.workspace_modules
  ADD CONSTRAINT workspace_modules_slug_check
  CHECK (module_slug IN ('core', 'juridico', 'canil', 'dev', 'obras', 'inspect', 'perito'));

-- Keep the established policy names and helper contract so existing demo
-- workspace behaviour remains compatible. Core is the only new direct insert.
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

REVOKE UPDATE, DELETE ON public.workspace_modules FROM authenticated;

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

CREATE OR REPLACE FUNCTION public.create_workspace_with_module(_name text, _module_slug text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE
  _user_id uuid := auth.uid();
  _workspace_id uuid;
  _workspace_name text := nullif(btrim(_name), '');
BEGIN
  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000';
  END IF;
  IF _module_slug IS DISTINCT FROM 'core' THEN
    RAISE EXCEPTION 'A criação inicial disponibiliza apenas o FKT Core gratuito'
      USING ERRCODE = '22023';
  END IF;
  IF _workspace_name IS NULL OR char_length(_workspace_name) > 100 THEN
    RAISE EXCEPTION 'Workspace name must contain between 1 and 100 characters'
      USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM public.workspaces w WHERE w.user_id = _user_id)
     OR EXISTS (SELECT 1 FROM public.workspace_members wm WHERE wm.user_id = _user_id) THEN
    RAISE EXCEPTION 'This account is already associated with a workspace'
      USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.workspaces (user_id, modulo, name)
  VALUES (_user_id, 'core', _workspace_name)
  RETURNING id INTO _workspace_id;
  INSERT INTO public.workspace_modules (workspace_id, module_slug, is_active, activated_by)
  VALUES (_workspace_id, 'core', true, _user_id);
  INSERT INTO public.user_workspace_preferences (workspace_id, user_id, active_module_slug)
  VALUES (_workspace_id, _user_id, 'core');
  INSERT INTO public.workspace_module_onboarding
    (workspace_id, module_slug, status, current_step, started_at, updated_at)
  VALUES (_workspace_id, 'core', 'in_progress', 'first_record', clock_timestamp(), clock_timestamp())
  ON CONFLICT (workspace_id, module_slug) DO NOTHING;
  RETURN _workspace_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.create_workspace_with_module(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_workspace_with_module(text, text) TO authenticated;
COMMENT ON FUNCTION public.create_workspace_with_module(text, text) IS
  'Cria o workspace principal com FKT Core gratuito; não activa módulos pagos.';
COMMIT;

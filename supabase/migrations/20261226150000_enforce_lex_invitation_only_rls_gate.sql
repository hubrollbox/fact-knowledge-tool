-- Keep legacy Lex activation rows from granting operational RLS access.
-- Global Admin retains the existing privileged workspace access model.
BEGIN;

CREATE OR REPLACE FUNCTION private.workspace_module_is_active(
  _workspace_id uuid,
  _module_slug text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT CASE
    WHEN _module_slug = 'juridico' THEN false
    ELSE EXISTS (
      SELECT 1
      FROM public.workspace_modules wm
      WHERE wm.workspace_id = _workspace_id
        AND wm.module_slug = _module_slug
        AND wm.is_active IS TRUE
    )
  END;
$function$;

REVOKE ALL ON FUNCTION private.workspace_module_is_active(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.workspace_module_is_active(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION private.workspace_module_access_allowed(
  _workspace_id uuid,
  _module_slug text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT auth.uid() IS NOT NULL
    AND (
      private.is_fkt_global_admin()
      OR EXISTS (
        SELECT 1
        FROM public.workspaces w
        WHERE w.id = _workspace_id
          AND private.workspace_module_is_active(w.id, _module_slug)
      )
    );
$function$;

REVOKE ALL ON FUNCTION private.workspace_module_access_allowed(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.workspace_module_access_allowed(uuid, text) TO authenticated;

DROP POLICY IF EXISTS fkt_module_access_gate ON public.juridico_clientes;
CREATE POLICY fkt_module_access_gate
  ON public.juridico_clientes
  AS RESTRICTIVE
  FOR ALL TO authenticated
  USING (private.workspace_module_access_allowed(workspace_id, 'juridico'))
  WITH CHECK (private.workspace_module_access_allowed(workspace_id, 'juridico'));

DROP POLICY IF EXISTS fkt_module_access_gate ON public.juridico_conflito_pesquisas;
CREATE POLICY fkt_module_access_gate
  ON public.juridico_conflito_pesquisas
  AS RESTRICTIVE
  FOR ALL TO authenticated
  USING (private.workspace_module_access_allowed(workspace_id, 'juridico'))
  WITH CHECK (private.workspace_module_access_allowed(workspace_id, 'juridico'));

COMMENT ON FUNCTION private.workspace_module_access_allowed(uuid, text) IS
  'Restrictive module gate. Non-admin access requires the central module entitlement predicate; invitation-only Lex remains denied even if legacy active rows exist. Global Admin retains the privileged access exception.';

COMMIT;

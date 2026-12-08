-- Enforce Inspect module activation in the shared authorization helpers.
-- Preserve the documented legacy rule only when no Inspect module row exists.
BEGIN;

CREATE OR REPLACE FUNCTION private.inspect_is_organisation_module_active(_organisation_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.inspect_organisations io
    JOIN public.workspaces w ON w.id = io.workspace_id
    WHERE io.id = _organisation_id
      AND io.status = 'active'
      AND (
        EXISTS (
          SELECT 1
          FROM public.workspace_modules wm
          WHERE wm.workspace_id = w.id
            AND wm.module_slug = 'inspect'
            AND wm.is_active = true
        )
        OR (
          w.modulo = 'inspect'
          AND NOT EXISTS (
            SELECT 1
            FROM public.workspace_modules wm
            WHERE wm.workspace_id = w.id
              AND wm.module_slug = 'inspect'
          )
        )
      )
  );
$function$;

REVOKE ALL ON FUNCTION private.inspect_is_organisation_module_active(uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.inspect_is_organisation_module_active(uuid)
  TO authenticated;

CREATE OR REPLACE FUNCTION private.inspect_is_audit_workspace_member(_audit_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.inspect_audits a
      JOIN public.inspect_organisations io ON io.id = a.inspect_organisation_id
      WHERE a.id = _audit_id
        AND private.inspect_is_organisation_module_active(io.id)
        AND private.workspace_role_for_current_user(io.workspace_id) IS NOT NULL
    );
$function$;

CREATE OR REPLACE FUNCTION private.inspect_is_audit_workspace_manager(_audit_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.inspect_audits a
      JOIN public.inspect_organisations io ON io.id = a.inspect_organisation_id
      WHERE a.id = _audit_id
        AND private.inspect_is_organisation_module_active(io.id)
        AND private.workspace_role_for_current_user(io.workspace_id) = 'owner'
    );
$function$;

CREATE OR REPLACE FUNCTION private.inspect_has_active_establishment_role(
  _organisation_id uuid,
  _establishment_id uuid,
  _roles text[]
)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND private.inspect_is_organisation_module_active(_organisation_id)
    AND EXISTS (
      SELECT 1
      FROM public.inspect_establishment_memberships m
      JOIN public.inspect_organisations io ON io.id = m.inspect_organisation_id
      JOIN public.inspect_establishments e
        ON e.id = m.establishment_id
       AND e.inspect_organisation_id = m.inspect_organisation_id
      JOIN public.workspaces w ON w.id = io.workspace_id
      WHERE m.inspect_organisation_id = _organisation_id
        AND m.establishment_id = _establishment_id
        AND io.status = 'active'
        AND e.status = 'active'
        AND m.user_id = (SELECT auth.uid())
        AND private.workspace_role_for_user(w.id, m.user_id) IS NOT NULL
        AND m.role = ANY (_roles)
        AND m.valid_from <= clock_timestamp()
        AND (m.valid_until IS NULL OR m.valid_until > clock_timestamp())
    );
$function$;

CREATE OR REPLACE FUNCTION private.inspect_can_read_establishment_history(
  _organisation_id uuid,
  _establishment_id uuid
)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND private.inspect_is_organisation_module_active(_organisation_id)
    AND EXISTS (
      SELECT 1
      FROM public.inspect_establishment_memberships m
      JOIN public.inspect_organisations io ON io.id = m.inspect_organisation_id
      JOIN public.inspect_establishments e
        ON e.id = m.establishment_id
       AND e.inspect_organisation_id = m.inspect_organisation_id
      JOIN public.workspaces w ON w.id = io.workspace_id
      WHERE m.inspect_organisation_id = _organisation_id
        AND m.establishment_id = _establishment_id
        AND m.user_id = (SELECT auth.uid())
        AND m.role IN ('manager', 'haccp_responsible', 'viewer')
        AND m.valid_from <= clock_timestamp()
        AND (m.valid_until IS NULL OR m.valid_until > clock_timestamp())
        AND private.workspace_role_for_user(w.id, m.user_id) IS NOT NULL
    );
$function$;

CREATE OR REPLACE FUNCTION private.inspect_is_active_establishment_member(
  _organisation_id uuid,
  _establishment_id uuid,
  _user_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT _user_id IS NOT NULL
    AND private.inspect_is_organisation_module_active(_organisation_id)
    AND EXISTS (
      SELECT 1
      FROM public.inspect_establishment_memberships m
      JOIN public.inspect_organisations io ON io.id = m.inspect_organisation_id
      JOIN public.workspaces w ON w.id = io.workspace_id
      WHERE m.inspect_organisation_id = _organisation_id
        AND m.establishment_id = _establishment_id
        AND m.user_id = _user_id
        AND m.role IN ('manager', 'haccp_responsible', 'staff')
        AND m.valid_from <= clock_timestamp()
        AND (m.valid_until IS NULL OR m.valid_until > clock_timestamp())
        AND (
          w.user_id = _user_id
          OR EXISTS (
            SELECT 1 FROM public.workspace_members wm
            WHERE wm.workspace_id = w.id AND wm.user_id = _user_id
          )
        )
    );
$function$;

CREATE OR REPLACE FUNCTION private.inspect_is_audit_module_active(_audit_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.inspect_audits a
    WHERE a.id = _audit_id
      AND private.inspect_is_organisation_module_active(a.inspect_organisation_id)
  );
$function$;

CREATE OR REPLACE FUNCTION private.inspect_can_manage_audit_templates(_organisation_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND private.inspect_is_organisation_module_active(_organisation_id)
    AND EXISTS (
      SELECT 1
      FROM public.inspect_organisations io
      JOIN public.workspaces w ON w.id = io.workspace_id
      WHERE io.id = _organisation_id
        AND private.workspace_role_for_current_user(w.id) = 'owner'
    );
$function$;

COMMENT ON FUNCTION private.inspect_is_organisation_module_active(uuid) IS
  'Single Inspect module gate. Explicit workspace_modules state is authoritative; legacy modulo fallback applies only when no Inspect row exists.';

COMMIT;

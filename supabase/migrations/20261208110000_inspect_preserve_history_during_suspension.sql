-- Preserve authorised historical reads and offboarding while Inspect is suspended.
-- Operational access and writes remain gated by the active module/organisation helpers.
BEGIN;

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
        AND private.workspace_role_for_current_user(io.workspace_id) = 'owner'
    );
$function$;

-- Assignment-based operational access must still require an active Inspect module.
CREATE OR REPLACE FUNCTION private.inspect_has_active_audit_assignment(
  _audit_id uuid,
  _roles text[] DEFAULT NULL
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND private.inspect_is_audit_workspace_member(_audit_id)
    AND EXISTS (
      SELECT 1
      FROM public.inspect_audit_assignments aa
      JOIN public.inspect_audits a ON a.id = aa.audit_id
      JOIN public.inspect_organisations io ON io.id = a.inspect_organisation_id
      JOIN public.inspect_establishments e
        ON e.id = a.establishment_id
       AND e.inspect_organisation_id = a.inspect_organisation_id
      WHERE aa.audit_id = _audit_id
        AND aa.user_id = (SELECT auth.uid())
        AND aa.status = 'active'
        AND aa.valid_from <= now()
        AND (aa.valid_until IS NULL OR aa.valid_until > now())
        AND private.inspect_is_organisation_module_active(io.id)
        AND io.status = 'active'
        AND e.status = 'active'
        AND (
          aa.assignment_role = 'observer'
          OR private.workspace_role_for_current_user(io.workspace_id) IN ('owner', 'editor')
        )
        AND (_roles IS NULL OR aa.assignment_role = ANY (_roles))
    );
$function$;

-- Historical reads survive suspension/archive and module deactivation, but only
-- for a still-authenticated member whose historical Inspect role remains valid.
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

-- Used only for controlled revocation/offboarding. Unlike the operational
-- helper, this deliberately ignores organisation/module active state.
CREATE OR REPLACE FUNCTION private.inspect_has_historical_establishment_role(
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
        AND m.role = ANY (_roles)
        AND m.valid_from <= clock_timestamp()
        AND (m.valid_until IS NULL OR m.valid_until > clock_timestamp())
        AND private.workspace_role_for_user(w.id, m.user_id) IS NOT NULL
    );
$function$;

REVOKE ALL ON FUNCTION private.inspect_has_historical_establishment_role(uuid, uuid, text[])
  FROM PUBLIC, anon, authenticated;

-- Keep the existing grant rules, but allow a current manager to revoke
-- subordinate roles while the organisation/module is suspended.
CREATE OR REPLACE FUNCTION private.inspect_can_manage_establishment_membership(
  _organisation_id uuid,
  _establishment_id uuid,
  _target_user_id uuid,
  _target_role text,
  _operation text
)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _workspace_id uuid;
  _actor_id uuid := (SELECT auth.uid());
  _core_role text;
BEGIN
  IF _actor_id IS NULL
    OR _target_user_id IS NULL
    OR _target_user_id = _actor_id
    OR _operation IS NULL
    OR _operation NOT IN ('grant', 'revoke')
    OR _target_role IS NULL
    OR _target_role NOT IN ('manager', 'haccp_responsible', 'staff', 'viewer') THEN
    RETURN false;
  END IF;

  SELECT io.workspace_id
    INTO _workspace_id
  FROM public.inspect_organisations io
  JOIN public.inspect_establishments e
    ON e.inspect_organisation_id = io.id
  WHERE io.id = _organisation_id
    AND e.id = _establishment_id;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  PERFORM 1
  FROM public.inspect_establishments e
  WHERE e.id = _establishment_id
    AND e.inspect_organisation_id = _organisation_id
  FOR UPDATE;

  _core_role := private.workspace_role_for_current_user(_workspace_id);

  IF _operation = 'grant' THEN
    IF NOT (
      EXISTS (
        SELECT 1 FROM public.workspaces w
        WHERE w.id = _workspace_id AND w.user_id = _target_user_id
      )
      OR EXISTS (
        SELECT 1 FROM public.workspace_members wm
        WHERE wm.workspace_id = _workspace_id
          AND wm.user_id = _target_user_id
      )
    ) THEN
      RETURN false;
    END IF;

    IF _target_role = 'manager' THEN
      RETURN _core_role = 'owner'
        AND NOT EXISTS (
          SELECT 1
          FROM public.inspect_establishment_memberships m
          WHERE m.inspect_organisation_id = _organisation_id
            AND m.establishment_id = _establishment_id
            AND m.role = 'manager'
            AND m.valid_from <= clock_timestamp()
            AND (m.valid_until IS NULL OR m.valid_until > clock_timestamp())
            AND EXISTS (
              SELECT 1
              FROM public.workspaces w
              WHERE w.id = _workspace_id
                AND (
                  w.user_id = m.user_id
                  OR EXISTS (
                    SELECT 1
                    FROM public.workspace_members wm
                    WHERE wm.workspace_id = w.id
                      AND wm.user_id = m.user_id
                  )
                )
            )
        );
    END IF;

    RETURN private.inspect_has_active_establishment_role(
      _organisation_id, _establishment_id, ARRAY['manager']::text[]
    );
  END IF;

  IF _target_role = 'manager' THEN
    RETURN _core_role = 'owner'
      AND EXISTS (
        SELECT 1
        FROM public.workspaces w
        WHERE w.id = _workspace_id
          AND (
            w.user_id = _actor_id
            OR EXISTS (
              SELECT 1
              FROM public.workspace_members wm
              WHERE wm.workspace_id = w.id
                AND wm.user_id = _actor_id
            )
          )
      );
  END IF;

  RETURN private.inspect_has_historical_establishment_role(
    _organisation_id, _establishment_id, ARRAY['manager']::text[]
  );
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_is_audit_workspace_member(uuid)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.inspect_is_audit_workspace_manager(uuid)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.inspect_has_active_audit_assignment(uuid, text[])
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.inspect_can_read_establishment_history(uuid, uuid)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.inspect_can_manage_establishment_membership(uuid, uuid, uuid, text, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.inspect_is_audit_workspace_member(uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_is_audit_workspace_manager(uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_has_active_audit_assignment(uuid, text[])
  TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_can_read_establishment_history(uuid, uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_can_manage_establishment_membership(uuid, uuid, uuid, text, text)
  TO authenticated;

COMMIT;

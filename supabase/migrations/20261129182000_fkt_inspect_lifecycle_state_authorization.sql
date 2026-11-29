-- FKT Inspect — enforce lifecycle state on operational access while preserving
-- management-only historical reads. Implements the policy approved in PR #220.
-- New migration only; historical migrations remain immutable.

CREATE OR REPLACE FUNCTION private.inspect_has_active_establishment_role(
  _organisation_id uuid,
  _establishment_id uuid,
  _roles text[]
)
RETURNS boolean
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.inspect_establishment_memberships m
      JOIN public.inspect_organisations io
        ON io.id = m.inspect_organisation_id
      JOIN public.inspect_establishments e
        ON e.id = m.establishment_id
       AND e.inspect_organisation_id = m.inspect_organisation_id
      JOIN public.workspaces w
        ON w.id = io.workspace_id
      WHERE m.inspect_organisation_id = _organisation_id
        AND m.establishment_id = _establishment_id
        AND io.status = 'active'
        AND e.status = 'active'
        AND m.user_id = (SELECT auth.uid())
        AND (
          w.user_id = m.user_id
          OR EXISTS (
            SELECT 1
            FROM public.workspace_members wm
            WHERE wm.workspace_id = w.id
              AND wm.user_id = m.user_id
          )
        )
        AND m.role = ANY (_roles)
        AND m.valid_from <= clock_timestamp()
        AND (m.valid_until IS NULL OR m.valid_until > clock_timestamp())
    );
$function$;

-- Historical reads are deliberately narrower than operational access:
-- only active manager/HACCP-responsible memberships in the linked Core workspace.
-- Organisation/establishment status is not checked, but membership validity is.
CREATE OR REPLACE FUNCTION private.inspect_can_read_establishment_history(
  _organisation_id uuid,
  _establishment_id uuid
)
RETURNS boolean
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.inspect_establishment_memberships m
      JOIN public.inspect_organisations io
        ON io.id = m.inspect_organisation_id
      JOIN public.inspect_establishments e
        ON e.id = m.establishment_id
       AND e.inspect_organisation_id = m.inspect_organisation_id
      JOIN public.workspaces w
        ON w.id = io.workspace_id
      WHERE m.inspect_organisation_id = _organisation_id
        AND m.establishment_id = _establishment_id
        AND m.user_id = (SELECT auth.uid())
        AND m.role IN ('manager', 'haccp_responsible')
        AND m.valid_from <= clock_timestamp()
        AND (m.valid_until IS NULL OR m.valid_until > clock_timestamp())
        AND (
          w.user_id = m.user_id
          OR EXISTS (
            SELECT 1
            FROM public.workspace_members wm
            WHERE wm.workspace_id = w.id
              AND wm.user_id = m.user_id
          )
        )
    );
$function$;

REVOKE ALL ON FUNCTION private.inspect_has_active_establishment_role(uuid, uuid, text[])
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.inspect_has_active_establishment_role(uuid, uuid, text[])
  TO authenticated;
REVOKE ALL ON FUNCTION private.inspect_can_read_establishment_history(uuid, uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.inspect_can_read_establishment_history(uuid, uuid)
  TO authenticated;

COMMENT ON FUNCTION private.inspect_has_active_establishment_role(uuid, uuid, text[]) IS
  'Autoriza operações e leituras operacionais apenas quando organização, estabelecimento, membership Core e função Inspect estão activos.';
COMMENT ON FUNCTION private.inspect_can_read_establishment_history(uuid, uuid) IS
  'Autoriza SELECT histórico apenas a manager/responsável HACCP com memberships Core e Inspect activas; ignora estado da organização/estabelecimento.';

-- Granting new operational roles is blocked outside active states. Revocation
-- remains available to Core owner/admin or the active Inspect manager so that
-- offboarding is still possible during suspension/inactivation.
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
SET search_path = pg_catalog, public, auth, private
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
    OR _target_role NOT IN ('manager', 'haccp_responsible', 'staff') THEN
    RETURN false;
  END IF;

  SELECT io.workspace_id
    INTO _workspace_id
  FROM public.inspect_organisations io
  JOIN public.inspect_establishments e
    ON e.inspect_organisation_id = io.id
  WHERE io.id = _organisation_id
    AND e.id = _establishment_id
    AND (
      _operation = 'revoke'
      OR (io.status = 'active' AND e.status = 'active')
    );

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
      RETURN _core_role IN ('owner', 'admin')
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
                    SELECT 1 FROM public.workspace_members wm
                    WHERE wm.workspace_id = w.id AND wm.user_id = m.user_id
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
    RETURN _core_role IN ('owner', 'admin');
  END IF;

  -- Only an active Inspect manager may revoke lower roles. This check is
  -- intentionally independent of organisation/establishment status.
  RETURN EXISTS (
    SELECT 1
    FROM public.inspect_establishment_memberships m
    JOIN public.inspect_organisations io ON io.id = m.inspect_organisation_id
    JOIN public.workspaces w ON w.id = io.workspace_id
    WHERE m.inspect_organisation_id = _organisation_id
      AND m.establishment_id = _establishment_id
      AND m.user_id = _actor_id
      AND m.role = 'manager'
      AND m.valid_from <= clock_timestamp()
      AND (m.valid_until IS NULL OR m.valid_until > clock_timestamp())
      AND (
        w.user_id = _actor_id
        OR EXISTS (
          SELECT 1 FROM public.workspace_members wm
          WHERE wm.workspace_id = w.id AND wm.user_id = _actor_id
        )
      )
  );
END;
$function$;

-- Managers and HACCP-responsibles retain access to membership history when
-- operational access is suspended; Core owner/admin retain their existing view.
DROP POLICY IF EXISTS inspect_establishment_memberships_select
  ON public.inspect_establishment_memberships;
CREATE POLICY inspect_establishment_memberships_select
  ON public.inspect_establishment_memberships
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.inspect_organisations io
      WHERE io.id = inspect_establishment_memberships.inspect_organisation_id
        AND (
          private.workspace_role_for_current_user(io.workspace_id) IN ('owner', 'admin')
          OR private.inspect_can_read_establishment_history(
            inspect_establishment_memberships.inspect_organisation_id,
            inspect_establishment_memberships.establishment_id
          )
        )
    )
  );

-- Establishment configuration: management may inspect history; staff only while active.
DROP POLICY IF EXISTS inspect_areas_select ON public.inspect_areas;
CREATE POLICY inspect_areas_select ON public.inspect_areas
  FOR SELECT TO authenticated
  USING (
    private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id)
    OR private.inspect_has_active_establishment_role(
      inspect_organisation_id, establishment_id, ARRAY['staff']::text[]
    )
  );

DROP POLICY IF EXISTS inspect_equipment_select ON public.inspect_equipment;
CREATE POLICY inspect_equipment_select ON public.inspect_equipment
  FOR SELECT TO authenticated
  USING (
    private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id)
    OR private.inspect_has_active_establishment_role(
      inspect_organisation_id, establishment_id, ARRAY['staff']::text[]
    )
  );

-- HACCP: managers retain read-only access to the plan history.
CREATE OR REPLACE FUNCTION private.inspect_can_read_food_safety_plan(
  _organisation_id uuid, _establishment_id uuid
)
RETURNS boolean
LANGUAGE sql VOLATILE SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.inspect_can_read_establishment_history(_organisation_id, _establishment_id)
    OR private.inspect_has_active_establishment_role(
      _organisation_id, _establishment_id, ARRAY['staff']::text[]
    );
$function$;

-- Editing, review, approval and publication remain active-state operations.
CREATE OR REPLACE FUNCTION private.inspect_can_edit_food_safety_plan(
  _organisation_id uuid, _establishment_id uuid
)
RETURNS boolean
LANGUAGE sql VOLATILE SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.inspect_has_active_establishment_role(
    _organisation_id, _establishment_id,
    ARRAY['manager','haccp_responsible']::text[]
  );
$function$;

-- Daily monitoring: management can read historical controls, assignments,
-- tasks, records and events. Staff access remains state- and assignment-bound.
DROP POLICY IF EXISTS inspect_monitoring_controls_select ON public.inspect_monitoring_controls;
CREATE POLICY inspect_monitoring_controls_select ON public.inspect_monitoring_controls
  FOR SELECT TO authenticated
  USING (
    private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id)
    OR private.inspect_has_active_establishment_role(
      inspect_organisation_id, establishment_id, ARRAY['staff']::text[]
    )
  );

DROP POLICY IF EXISTS inspect_monitoring_assignments_select ON public.inspect_monitoring_assignments;
CREATE POLICY inspect_monitoring_assignments_select ON public.inspect_monitoring_assignments
  FOR SELECT TO authenticated
  USING (
    private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id)
    OR (
      user_id = (SELECT auth.uid())
      AND private.inspect_has_active_establishment_role(
        inspect_organisation_id, establishment_id, ARRAY['staff']::text[]
      )
    )
  );

DROP POLICY IF EXISTS inspect_monitoring_tasks_select ON public.inspect_monitoring_tasks;
CREATE POLICY inspect_monitoring_tasks_select ON public.inspect_monitoring_tasks
  FOR SELECT TO authenticated
  USING (
    private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id)
    OR (
      private.inspect_has_active_establishment_role(
        inspect_organisation_id, establishment_id, ARRAY['staff']::text[]
      )
      AND EXISTS (
        SELECT 1
        FROM public.inspect_monitoring_assignments a
        WHERE a.monitoring_control_id = inspect_monitoring_tasks.monitoring_control_id
          AND a.inspect_organisation_id = inspect_monitoring_tasks.inspect_organisation_id
          AND a.establishment_id = inspect_monitoring_tasks.establishment_id
          AND a.user_id = (SELECT auth.uid())
          AND a.valid_from <= clock_timestamp()
          AND (a.valid_until IS NULL OR a.valid_until > clock_timestamp())
      )
    )
  );

DROP POLICY IF EXISTS inspect_monitoring_records_select ON public.inspect_monitoring_records;
CREATE POLICY inspect_monitoring_records_select ON public.inspect_monitoring_records
  FOR SELECT TO authenticated
  USING (
    private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id)
    OR (
      recorded_by = (SELECT auth.uid())
      AND private.inspect_has_active_establishment_role(
        inspect_organisation_id, establishment_id, ARRAY['staff']::text[]
      )
    )
  );

DROP POLICY IF EXISTS inspect_monitoring_record_events_select ON public.inspect_monitoring_record_events;
CREATE POLICY inspect_monitoring_record_events_select ON public.inspect_monitoring_record_events
  FOR SELECT TO authenticated
  USING (
    private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id)
    OR EXISTS (
      SELECT 1
      FROM public.inspect_monitoring_records r
      WHERE r.id = inspect_monitoring_record_events.monitoring_record_id
        AND r.inspect_organisation_id = inspect_monitoring_record_events.inspect_organisation_id
        AND r.establishment_id = inspect_monitoring_record_events.establishment_id
        AND r.recorded_by = (SELECT auth.uid())
        AND private.inspect_has_active_establishment_role(
          r.inspect_organisation_id, r.establishment_id, ARRAY['staff']::text[]
        )
    )
  );

-- Cleaning/hygiene follows the same lifecycle rule.
DROP POLICY IF EXISTS inspect_cleaning_plans_select ON public.inspect_cleaning_plans;
CREATE POLICY inspect_cleaning_plans_select ON public.inspect_cleaning_plans
  FOR SELECT TO authenticated
  USING (
    private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id)
    OR private.inspect_has_active_establishment_role(
      inspect_organisation_id, establishment_id, ARRAY['staff']::text[]
    )
  );

DROP POLICY IF EXISTS inspect_cleaning_assignments_select ON public.inspect_cleaning_assignments;
CREATE POLICY inspect_cleaning_assignments_select ON public.inspect_cleaning_assignments
  FOR SELECT TO authenticated
  USING (
    private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id)
    OR (
      user_id = (SELECT auth.uid())
      AND private.inspect_has_active_establishment_role(
        inspect_organisation_id, establishment_id, ARRAY['staff']::text[]
      )
    )
  );

DROP POLICY IF EXISTS inspect_cleaning_tasks_select ON public.inspect_cleaning_tasks;
CREATE POLICY inspect_cleaning_tasks_select ON public.inspect_cleaning_tasks
  FOR SELECT TO authenticated
  USING (
    private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id)
    OR (
      private.inspect_has_active_establishment_role(
        inspect_organisation_id, establishment_id, ARRAY['staff']::text[]
      )
      AND EXISTS (
        SELECT 1
        FROM public.inspect_cleaning_assignments a
        WHERE a.cleaning_plan_id = inspect_cleaning_tasks.cleaning_plan_id
          AND a.inspect_organisation_id = inspect_cleaning_tasks.inspect_organisation_id
          AND a.establishment_id = inspect_cleaning_tasks.establishment_id
          AND a.user_id = (SELECT auth.uid())
          AND a.valid_from <= clock_timestamp()
          AND (a.valid_until IS NULL OR a.valid_until > clock_timestamp())
      )
    )
  );

DROP POLICY IF EXISTS inspect_cleaning_records_select ON public.inspect_cleaning_records;
CREATE POLICY inspect_cleaning_records_select ON public.inspect_cleaning_records
  FOR SELECT TO authenticated
  USING (
    private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id)
    OR (
      performed_by = (SELECT auth.uid())
      AND private.inspect_has_active_establishment_role(
        inspect_organisation_id, establishment_id, ARRAY['staff']::text[]
      )
    )
  );

DROP POLICY IF EXISTS inspect_cleaning_record_events_select ON public.inspect_cleaning_record_events;
CREATE POLICY inspect_cleaning_record_events_select ON public.inspect_cleaning_record_events
  FOR SELECT TO authenticated
  USING (
    private.inspect_can_read_establishment_history(inspect_organisation_id, establishment_id)
    OR EXISTS (
      SELECT 1
      FROM public.inspect_cleaning_records r
      WHERE r.id = inspect_cleaning_record_events.cleaning_record_id
        AND r.inspect_organisation_id = inspect_cleaning_record_events.inspect_organisation_id
        AND r.establishment_id = inspect_cleaning_record_events.establishment_id
        AND r.performed_by = (SELECT auth.uid())
        AND private.inspect_has_active_establishment_role(
          r.inspect_organisation_id, r.establishment_id, ARRAY['staff']::text[]
        )
    )
  );

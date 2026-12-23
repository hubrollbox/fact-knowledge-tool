-- Replace the legacy Core trial gate with permanent-free, inactivity-based eligibility.
-- Keep the legacy status RPC shape temporarily for client compatibility; its
-- allowed value now comes exclusively from the activity rule.
BEGIN;

CREATE OR REPLACE FUNCTION private.workspace_core_access_allowed(_workspace_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.workspace_core_activity_access_allowed(_workspace_id);
$function$;

REVOKE ALL ON FUNCTION private.workspace_core_access_allowed(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.workspace_core_access_allowed(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.fkt_core_access_status(_workspace_id uuid)
RETURNS TABLE (
  allowed boolean,
  trial_expires_at timestamptz,
  has_active_operational_module boolean,
  is_legacy_workspace boolean
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT private.workspace_can_read(_workspace_id) THEN
    RAISE EXCEPTION 'Workspace access denied' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    private.workspace_core_activity_access_allowed(_workspace_id),
    rp.trial_expires_at,
    EXISTS (
      SELECT 1 FROM public.workspace_modules wm
      WHERE wm.workspace_id = _workspace_id
        AND wm.is_active = true
        AND wm.module_slug <> 'core'
    ),
    rp.workspace_id IS NULL
  FROM (SELECT _workspace_id AS workspace_id) requested
  LEFT JOIN public.workspace_registration_profiles rp
    ON rp.workspace_id = requested.workspace_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_core_access_status(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_core_access_status(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.fkt_global_admin_inactive_core_workspaces_list()
RETURNS TABLE (
  workspace_id uuid,
  workspace_name text,
  owner_email text,
  last_functional_activity_at timestamptz,
  last_admin_reactivation_at timestamptz,
  access_baseline_at timestamptz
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
    w.name,
    owner.email::text,
    s.last_functional_activity_at,
    s.last_admin_reactivation_at,
    s.access_baseline_at
  FROM private.workspace_core_activity_state s
  JOIN public.workspaces w ON w.id = s.workspace_id
  LEFT JOIN auth.users owner ON owner.id = w.user_id
  WHERE NOT EXISTS (
    SELECT 1 FROM public.workspace_modules wm
    WHERE wm.workspace_id = w.id
      AND wm.is_active = true
      AND wm.module_slug <> 'core'
  )
  AND GREATEST(
    COALESCE(s.last_functional_activity_at, '-infinity'::timestamptz),
    COALESCE(s.last_admin_reactivation_at, '-infinity'::timestamptz),
    s.access_baseline_at
  ) <= transaction_timestamp() - interval '12 months'
  ORDER BY s.access_baseline_at ASC, w.created_at ASC;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_global_admin_inactive_core_workspaces_list()
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_global_admin_inactive_core_workspaces_list()
  TO authenticated;

-- Stop creating obsolete trial countdowns. Existing generated events are
-- removed because they no longer represent a real deadline or user action.
DROP TRIGGER IF EXISTS workspace_core_trial_countdown_insert
  ON public.workspace_registration_profiles;
DROP FUNCTION IF EXISTS private.create_workspace_core_trial_countdown();
DELETE FROM public.countdown_events
WHERE settings ->> 'systemEvent' = 'core_trial';

-- Retire the obsolete trial-management RPCs. Keep the historical audit table:
-- the global administrative timeline still reads its prior entries.
DROP FUNCTION IF EXISTS public.fkt_global_admin_core_trials_list();
DROP FUNCTION IF EXISTS public.fkt_global_admin_extend_core_trial(uuid, timestamptz, text);
DROP FUNCTION IF EXISTS public.fkt_global_admin_core_trial_audit_list();

COMMIT;

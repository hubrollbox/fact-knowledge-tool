-- FKT Core: activity-based eligibility foundation.
-- This migration records authenticated functional writes but deliberately does
-- not replace the trial gate yet. Module coverage must be completed first.
BEGIN;

CREATE TABLE IF NOT EXISTS private.workspace_core_activity_state (
  workspace_id uuid PRIMARY KEY
    REFERENCES public.workspaces(id) ON DELETE CASCADE,
  last_functional_activity_at timestamptz,
  last_admin_reactivation_at timestamptz,
  access_baseline_at timestamptz NOT NULL DEFAULT transaction_timestamp(),
  created_at timestamptz NOT NULL DEFAULT transaction_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT transaction_timestamp(),
  CONSTRAINT workspace_core_activity_state_timestamp_check CHECK (
    last_functional_activity_at IS NULL
    OR last_functional_activity_at >= access_baseline_at
    OR last_admin_reactivation_at IS NOT NULL
  )
);

CREATE TABLE IF NOT EXISTS private.workspace_core_activity_reactivation_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL
    REFERENCES public.workspaces(id) ON DELETE CASCADE,
  actor_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  reason text NOT NULL,
  reactivated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT workspace_core_activity_reactivation_reason_check
    CHECK (char_length(btrim(reason)) BETWEEN 1 AND 500)
);

REVOKE ALL ON TABLE private.workspace_core_activity_state
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON TABLE private.workspace_core_activity_reactivation_audit
  FROM PUBLIC, anon, authenticated, service_role;

-- Existing workspaces receive a transition baseline at deployment time. This
-- prevents the new rule from immediately blocking accounts with no activity log.
INSERT INTO private.workspace_core_activity_state (workspace_id, access_baseline_at)
SELECT w.id, transaction_timestamp()
FROM public.workspaces w
ON CONFLICT (workspace_id) DO NOTHING;

CREATE OR REPLACE FUNCTION private.seed_workspace_core_activity_state()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  INSERT INTO private.workspace_core_activity_state (
    workspace_id, access_baseline_at
  ) VALUES (
    NEW.id, transaction_timestamp()
  )
  ON CONFLICT (workspace_id) DO NOTHING;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.seed_workspace_core_activity_state()
  FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS workspace_core_activity_state_seed ON public.workspaces;
CREATE TRIGGER workspace_core_activity_state_seed
AFTER INSERT ON public.workspaces
FOR EACH ROW
EXECUTE FUNCTION private.seed_workspace_core_activity_state();

CREATE OR REPLACE FUNCTION private.track_workspace_core_functional_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _workspace_id uuid;
  _actor_id uuid := auth.uid();
  _changed boolean := true;
  _occurred_at timestamptz := clock_timestamp();
BEGIN
  IF TG_OP = 'DELETE' THEN
    _workspace_id := OLD.workspace_id;
  ELSE
    _workspace_id := NEW.workspace_id;
  END IF;

  -- Ignore no-op updates (including updated_at-only changes).
  IF TG_OP = 'UPDATE' THEN
    _changed := (to_jsonb(NEW) - 'updated_at')
      IS DISTINCT FROM (to_jsonb(OLD) - 'updated_at');
  END IF;

  -- The successful DML/RPC has already passed its own RLS/permission checks.
  -- Requiring an authenticated workspace member excludes service jobs and
  -- unauthenticated maintenance; Global Admin operations are not customer use.
  IF _actor_id IS NOT NULL
     AND _changed
     AND NOT private.is_fkt_global_admin()
     AND private.workspace_can_read(_workspace_id) THEN
    INSERT INTO private.workspace_core_activity_state AS activity_state (
      workspace_id, last_functional_activity_at, access_baseline_at,
      created_at, updated_at
    ) VALUES (
      _workspace_id, _occurred_at, _occurred_at, _occurred_at, _occurred_at
    )
    ON CONFLICT (workspace_id) DO UPDATE
      SET last_functional_activity_at = GREATEST(
            COALESCE(activity_state.last_functional_activity_at, '-infinity'::timestamptz),
            EXCLUDED.last_functional_activity_at
          ),
          updated_at = EXCLUDED.updated_at;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.track_workspace_core_functional_activity()
  FROM PUBLIC, anon, authenticated, service_role;

-- Core operational writes.
DO $activity_triggers$
DECLARE
  _table_name text;
BEGIN
  FOREACH _table_name IN ARRAY ARRAY[
    'core_entities',
    'core_projects',
    'core_project_entities',
    'core_subjects',
    'core_subject_entities',
    'core_subject_projects',
    'core_subject_tasks',
    'core_tasks',
    'finance_accounts',
    'finance_items',
    'finance_transactions'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I',
      'fkt_core_activity_track', _table_name);
    EXECUTE format(
      'CREATE TRIGGER %I AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION private.track_workspace_core_functional_activity()',
      'fkt_core_activity_track', _table_name
    );
  END LOOP;
END;
$activity_triggers$;

CREATE OR REPLACE FUNCTION private.workspace_core_activity_access_allowed(
  _workspace_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT CASE
    WHEN _workspace_id IS NULL THEN false
    WHEN private.is_fkt_global_admin() THEN true
    WHEN EXISTS (
      SELECT 1
      FROM public.workspace_modules wm
      WHERE wm.workspace_id = _workspace_id
        AND wm.is_active = true
        AND wm.module_slug <> 'core'
    ) THEN true
    WHEN NOT EXISTS (
      SELECT 1
      FROM private.workspace_core_activity_state s
      WHERE s.workspace_id = _workspace_id
    ) THEN true
    ELSE (
      SELECT GREATEST(
        COALESCE(s.last_functional_activity_at, '-infinity'::timestamptz),
        COALESCE(s.last_admin_reactivation_at, '-infinity'::timestamptz),
        s.access_baseline_at
      ) > transaction_timestamp() - interval '12 months'
      FROM private.workspace_core_activity_state s
      WHERE s.workspace_id = _workspace_id
    )
  END;
$function$;

REVOKE ALL ON FUNCTION private.workspace_core_activity_access_allowed(uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.workspace_core_activity_access_allowed(uuid)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.fkt_global_admin_reactivate_core_access(
  _workspace_id uuid,
  _reason text
)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor_id uuid := auth.uid();
  _clean_reason text := nullif(btrim(_reason), '');
  _state private.workspace_core_activity_state%ROWTYPE;
  _inactive boolean;
  _reactivated_at timestamptz := clock_timestamp();
BEGIN
  IF _actor_id IS NULL OR NOT private.is_fkt_global_admin() THEN
    RAISE EXCEPTION 'Acesso reservado ao Administrador Global'
      USING ERRCODE = '42501';
  END IF;
  IF _clean_reason IS NULL OR char_length(_clean_reason) > 500 THEN
    RAISE EXCEPTION 'Indique um motivo com até 500 caracteres'
      USING ERRCODE = '22023';
  END IF;

  SELECT * INTO _state
  FROM private.workspace_core_activity_state
  WHERE workspace_id = _workspace_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Estado de actividade do workspace não encontrado'
      USING ERRCODE = 'P0002';
  END IF;

  _inactive := NOT EXISTS (
    SELECT 1
    FROM public.workspace_modules wm
    WHERE wm.workspace_id = _workspace_id
      AND wm.is_active = true
      AND wm.module_slug <> 'core'
  ) AND GREATEST(
    COALESCE(_state.last_functional_activity_at, '-infinity'::timestamptz),
    COALESCE(_state.last_admin_reactivation_at, '-infinity'::timestamptz),
    _state.access_baseline_at
  ) <= _reactivated_at - interval '12 months';

  IF NOT _inactive THEN
    RAISE EXCEPTION 'O workspace ainda não está bloqueado por inactividade'
      USING ERRCODE = '22023';
  END IF;

  UPDATE private.workspace_core_activity_state
  SET last_admin_reactivation_at = _reactivated_at,
      updated_at = _reactivated_at
  WHERE workspace_id = _workspace_id;

  INSERT INTO private.workspace_core_activity_reactivation_audit (
    workspace_id, actor_user_id, reason, reactivated_at
  ) VALUES (
    _workspace_id, _actor_id, _clean_reason, _reactivated_at
  );

  RETURN _reactivated_at;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_global_admin_reactivate_core_access(uuid, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_global_admin_reactivate_core_access(uuid, text)
  TO authenticated;

COMMIT;

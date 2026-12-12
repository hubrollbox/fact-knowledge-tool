-- FKT Core V1: enforce the free-period expiry without changing module RLS.
BEGIN;

CREATE TABLE IF NOT EXISTS private.workspace_core_trial_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  actor_user_id uuid NOT NULL REFERENCES auth.users(id),
  previous_expiry timestamptz NOT NULL,
  new_expiry timestamptz NOT NULL,
  note text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT workspace_core_trial_audit_note_length
    CHECK (char_length(btrim(note)) BETWEEN 1 AND 500),
  CONSTRAINT workspace_core_trial_audit_expiry_order
    CHECK (new_expiry > previous_expiry)
);

REVOKE ALL ON TABLE private.workspace_core_trial_audit FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.create_workspace_core_trial_countdown()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  INSERT INTO public.countdown_events (workspace_id, title, target_date, settings)
  VALUES (
    NEW.workspace_id,
    'Período gratuito do FKT Core',
    NEW.trial_expires_at,
    jsonb_build_object(
      'colorTheme', '#2563eb',
      'showSeconds', true,
      'modeAfterEnd', 'finished',
      'systemEvent', 'core_trial'
    )
  );
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.create_workspace_core_trial_countdown() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS workspace_core_trial_countdown_insert ON public.workspace_registration_profiles;
CREATE TRIGGER workspace_core_trial_countdown_insert
AFTER INSERT ON public.workspace_registration_profiles
FOR EACH ROW
EXECUTE FUNCTION private.create_workspace_core_trial_countdown();

CREATE OR REPLACE FUNCTION private.workspace_core_access_allowed(_workspace_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT CASE
    WHEN _workspace_id IS NULL THEN false
    WHEN private.is_fkt_global_admin() THEN true
    WHEN NOT EXISTS (
      SELECT 1
      FROM public.workspace_registration_profiles rp
      WHERE rp.workspace_id = _workspace_id
    ) THEN true
    WHEN EXISTS (
      SELECT 1
      FROM public.workspace_modules wm
      WHERE wm.workspace_id = _workspace_id
        AND wm.is_active = true
        AND wm.module_slug <> 'core'
    ) THEN true
    ELSE EXISTS (
      SELECT 1
      FROM public.workspace_registration_profiles rp
      WHERE rp.workspace_id = _workspace_id
        AND rp.trial_expires_at > clock_timestamp()
    )
  END;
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
    private.workspace_core_access_allowed(_workspace_id),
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

CREATE OR REPLACE FUNCTION public.fkt_global_admin_core_trials_list()
RETURNS TABLE (
  workspace_id uuid,
  workspace_name text,
  owner_email text,
  trial_expires_at timestamptz,
  has_active_operational_module boolean,
  core_access_allowed boolean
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
    u.email::text,
    rp.trial_expires_at,
    EXISTS (
      SELECT 1 FROM public.workspace_modules wm
      WHERE wm.workspace_id = w.id
        AND wm.is_active = true
        AND wm.module_slug <> 'core'
    ),
    private.workspace_core_access_allowed(w.id)
  FROM public.workspace_registration_profiles rp
  JOIN public.workspaces w ON w.id = rp.workspace_id
  LEFT JOIN auth.users u ON u.id = w.user_id
  ORDER BY rp.trial_expires_at ASC, w.created_at ASC;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_global_admin_core_trials_list() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_global_admin_core_trials_list() TO authenticated;

CREATE OR REPLACE FUNCTION public.fkt_global_admin_extend_core_trial(
  _workspace_id uuid,
  _new_expiry timestamptz,
  _note text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := auth.uid();
  _previous_expiry timestamptz;
  _clean_note text := nullif(btrim(_note), '');
BEGIN
  IF _actor IS NULL OR NOT private.is_fkt_global_admin() THEN
    RAISE EXCEPTION 'Acesso reservado ao Administrador Global'
      USING ERRCODE = '42501';
  END IF;
  IF _new_expiry IS NULL OR _new_expiry <= clock_timestamp() THEN
    RAISE EXCEPTION 'A nova data de validade tem de ser futura'
      USING ERRCODE = '22023';
  END IF;
  IF _clean_note IS NULL OR char_length(_clean_note) > 500 THEN
    RAISE EXCEPTION 'Indique um motivo com até 500 caracteres'
      USING ERRCODE = '22023';
  END IF;

  SELECT rp.trial_expires_at
    INTO _previous_expiry
  FROM public.workspace_registration_profiles rp
  WHERE rp.workspace_id = _workspace_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Não existe período gratuito configurado para este workspace'
      USING ERRCODE = 'P0002';
  END IF;
  IF _new_expiry <= _previous_expiry THEN
    RAISE EXCEPTION 'A nova data tem de ser posterior à validade actual'
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.workspace_registration_profiles
  SET trial_expires_at = _new_expiry,
      updated_at = clock_timestamp()
  WHERE workspace_id = _workspace_id;

  INSERT INTO private.workspace_core_trial_audit (
    workspace_id, actor_user_id, previous_expiry, new_expiry, note
  ) VALUES (
    _workspace_id, _actor, _previous_expiry, _new_expiry, _clean_note
  );

  UPDATE public.countdown_events
  SET target_date = _new_expiry,
      updated_at = clock_timestamp()
  WHERE workspace_id = _workspace_id
    AND settings ->> 'systemEvent' = 'core_trial';
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_global_admin_extend_core_trial(uuid, timestamptz, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_global_admin_extend_core_trial(uuid, timestamptz, text)
  TO authenticated;

-- System-managed trial countdowns are visible to workspace members but cannot
-- be forged, edited or deleted through the ordinary countdown UI/RLS policies.
DROP POLICY IF EXISTS countdown_events_insert_workspace ON public.countdown_events;
CREATE POLICY countdown_events_insert_workspace
  ON public.countdown_events
  FOR INSERT TO authenticated
  WITH CHECK (
    private.workspace_can_write(workspace_id)
    AND settings ->> 'systemEvent' IS DISTINCT FROM 'core_trial'
  );

DROP POLICY IF EXISTS countdown_events_update_workspace ON public.countdown_events;
CREATE POLICY countdown_events_update_workspace
  ON public.countdown_events
  FOR UPDATE TO authenticated
  USING (
    private.workspace_can_write(workspace_id)
    AND settings ->> 'systemEvent' IS DISTINCT FROM 'core_trial'
  )
  WITH CHECK (
    private.workspace_can_write(workspace_id)
    AND settings ->> 'systemEvent' IS DISTINCT FROM 'core_trial'
  );

DROP POLICY IF EXISTS countdown_events_delete_workspace ON public.countdown_events;
CREATE POLICY countdown_events_delete_workspace
  ON public.countdown_events
  FOR DELETE TO authenticated
  USING (
    private.workspace_can_write(workspace_id)
    AND settings ->> 'systemEvent' IS DISTINCT FROM 'core_trial'
  );

CREATE OR REPLACE FUNCTION public.fkt_global_admin_core_trial_audit_list()
RETURNS TABLE (
  id uuid,
  workspace_id uuid,
  workspace_name text,
  actor_email text,
  previous_expiry timestamptz,
  new_expiry timestamptz,
  note text,
  created_at timestamptz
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
    a.id,
    a.workspace_id,
    w.name,
    u.email::text,
    a.previous_expiry,
    a.new_expiry,
    a.note,
    a.created_at
  FROM private.workspace_core_trial_audit a
  JOIN public.workspaces w ON w.id = a.workspace_id
  LEFT JOIN auth.users u ON u.id = a.actor_user_id
  ORDER BY a.created_at DESC
  LIMIT 100;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_global_admin_core_trial_audit_list() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_global_admin_core_trial_audit_list() TO authenticated;

COMMIT;

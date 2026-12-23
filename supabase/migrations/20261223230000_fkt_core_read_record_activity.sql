-- Replace the client-callable Cofre activity marker with a real read operation.
-- The Cofre foundation is not yet an operational read service; do not expose a
-- callable marker that could be invoked without returning document bytes.
BEGIN;

DROP FUNCTION IF EXISTS public.fkt_core_record_document_view(uuid, uuid);

CREATE TABLE private.workspace_core_read_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  record_type text NOT NULL CHECK (record_type IN ('entity','project','subject','task')),
  record_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX workspace_core_read_events_workspace_created_idx
  ON private.workspace_core_read_events(workspace_id, created_at DESC);

ALTER TABLE private.workspace_core_read_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.workspace_core_read_events
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.fkt_core_read_record(
  _record_type text,
  _record_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor_id uuid := auth.uid();
  _workspace_id uuid;
  _record jsonb;
  _now timestamptz := clock_timestamp();
BEGIN
  IF _actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000';
  END IF;

  CASE _record_type
    WHEN 'entity' THEN
      SELECT to_jsonb(r), r.workspace_id INTO _record, _workspace_id
      FROM public.core_entities r WHERE r.id = _record_id;
    WHEN 'project' THEN
      SELECT to_jsonb(r), r.workspace_id INTO _record, _workspace_id
      FROM public.core_projects r WHERE r.id = _record_id;
    WHEN 'subject' THEN
      SELECT to_jsonb(r), r.workspace_id INTO _record, _workspace_id
      FROM public.core_subjects r WHERE r.id = _record_id;
    WHEN 'task' THEN
      SELECT to_jsonb(r), r.workspace_id INTO _record, _workspace_id
      FROM public.core_tasks r WHERE r.id = _record_id;
    ELSE
      RAISE EXCEPTION 'Unsupported Core record type' USING ERRCODE = '22023';
  END CASE;

  IF _record IS NULL OR _workspace_id IS NULL THEN
    RAISE EXCEPTION 'Record not found' USING ERRCODE = 'P0002';
  END IF;

  IF NOT private.workspace_can_read(_workspace_id) THEN
    RAISE EXCEPTION 'Workspace access denied' USING ERRCODE = '42501';
  END IF;

  INSERT INTO private.workspace_core_read_events(workspace_id, actor_id, record_type, record_id)
  VALUES (_workspace_id, _actor_id, _record_type, _record_id);

  IF NOT private.is_fkt_global_admin() THEN
    INSERT INTO private.workspace_core_activity_state AS activity_state (
      workspace_id, last_functional_activity_at, access_baseline_at,
      created_at, updated_at
    ) VALUES (_workspace_id, _now, _now, _now, _now)
    ON CONFLICT (workspace_id) DO UPDATE
      SET last_functional_activity_at = GREATEST(
            COALESCE(activity_state.last_functional_activity_at, '-infinity'::timestamptz),
            EXCLUDED.last_functional_activity_at
          ),
          updated_at = EXCLUDED.updated_at;
  END IF;

  RETURN _record;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_core_read_record(text, uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_core_read_record(text, uuid)
  TO authenticated;

COMMENT ON FUNCTION public.fkt_core_read_record(text, uuid) IS
  'Consulta e devolve um registo Core concreto, validando acesso ao workspace e registando a leitura como actividade funcional na mesma transacção. Não serve para listagens ou navegação.';

COMMIT;

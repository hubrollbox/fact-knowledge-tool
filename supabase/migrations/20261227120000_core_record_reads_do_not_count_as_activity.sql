-- Core record reads are auditable but are not functional activity.
-- The approved inactivity rule excludes reading, navigation and login.
BEGIN;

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

  RETURN _record;
END;
$function$;

COMMENT ON FUNCTION public.fkt_core_read_record(text, uuid) IS
  'Consulta e devolve um registo Core concreto, valida o acesso ao workspace e regista a leitura para auditoria. A leitura não actualiza a actividade funcional nem prolonga a elegibilidade do Core.';

COMMIT;

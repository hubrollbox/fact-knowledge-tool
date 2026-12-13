BEGIN;

-- Save a project and replace its entity links in one database transaction.
-- SECURITY INVOKER keeps the caller's RLS policies and table privileges in force.
CREATE OR REPLACE FUNCTION public.save_core_project_with_entities(
  p_workspace_id uuid,
  p_project_id uuid,
  p_name text,
  p_description text,
  p_status text,
  p_start_date date,
  p_due_date date,
  p_entity_ids uuid[] DEFAULT '{}'::uuid[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  _project_id uuid;
  _entity_ids uuid[];
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000';
  END IF;

  IF p_workspace_id IS NULL OR p_name IS NULL OR char_length(btrim(p_name)) NOT BETWEEN 1 AND 180 THEN
    RAISE EXCEPTION 'Invalid workspace or project name' USING ERRCODE = '22023';
  END IF;

  IF p_start_date IS NOT NULL AND p_due_date IS NOT NULL AND p_due_date < p_start_date THEN
    RAISE EXCEPTION 'Project due date cannot precede start date' USING ERRCODE = '22023';
  END IF;

  SELECT COALESCE(array_agg(DISTINCT entity_id), '{}'::uuid[])
    INTO _entity_ids
  FROM unnest(COALESCE(p_entity_ids, '{}'::uuid[])) AS entity_id;

  IF p_project_id IS NULL THEN
    INSERT INTO public.core_projects (
      workspace_id, name, description, status, start_date, due_date, created_by
    ) VALUES (
      p_workspace_id, btrim(p_name), NULLIF(btrim(p_description), ''),
      p_status, p_start_date, p_due_date, auth.uid()
    )
    RETURNING id INTO _project_id;
  ELSE
    UPDATE public.core_projects
       SET name = btrim(p_name),
           description = NULLIF(btrim(p_description), ''),
           status = p_status,
           start_date = p_start_date,
           due_date = p_due_date
     WHERE id = p_project_id
       AND workspace_id = p_workspace_id
    RETURNING id INTO _project_id;

    IF _project_id IS NULL THEN
      RAISE EXCEPTION 'Project not found or not writable in this workspace' USING ERRCODE = '42501';
    END IF;
  END IF;

  DELETE FROM public.core_project_entities
   WHERE project_id = _project_id
     AND workspace_id = p_workspace_id;

  INSERT INTO public.core_project_entities (
    workspace_id, project_id, entity_id, created_by
  )
  SELECT p_workspace_id, _project_id, entity_id, auth.uid()
    FROM unnest(_entity_ids) AS entity_id
  ON CONFLICT (project_id, entity_id) DO NOTHING;

  RETURN _project_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.save_core_project_with_entities(
  uuid, uuid, text, text, text, date, date, uuid[]
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_core_project_with_entities(
  uuid, uuid, text, text, text, date, date, uuid[]
) TO authenticated;

COMMENT ON FUNCTION public.save_core_project_with_entities(
  uuid, uuid, text, text, text, date, date, uuid[]
) IS 'Atomically creates or updates a Core project and replaces its entity associations under the caller RLS policies.';

COMMIT;

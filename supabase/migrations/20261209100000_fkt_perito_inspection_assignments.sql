-- FKT Perito: controlled assignment of inspections to workspace technicians.
-- Assignment is operational metadata only; it does not grant workspace or table access.
BEGIN;

CREATE INDEX IF NOT EXISTS perito_inspections_lead_technician_queue_idx
  ON public.perito_inspections (workspace_id, lead_technician_id, status, scheduled_at);

CREATE OR REPLACE FUNCTION private.perito_assign_inspection(
  _workspace_id uuid,
  _inspection_id uuid,
  _technician_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid;
  _assigned_id uuid;
BEGIN
  _actor := private.perito_assert_workspace_write(_workspace_id);

  IF NOT EXISTS (
    SELECT 1
    FROM public.perito_inspections i
    WHERE i.id = _inspection_id
      AND i.workspace_id = _workspace_id
  ) THEN
    RAISE EXCEPTION 'Vistoria inexistente neste workspace'
      USING ERRCODE = '23503';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.workspaces w
    WHERE w.id = _workspace_id
      AND (
        w.user_id = _technician_id
        OR EXISTS (
          SELECT 1
          FROM public.workspace_members wm
          WHERE wm.workspace_id = w.id
            AND wm.user_id = _technician_id
            AND wm.role IN ('editor', 'viewer')
        )
      )
  ) THEN
    RAISE EXCEPTION 'O técnico tem de pertencer ao mesmo workspace'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.perito_inspections
  SET lead_technician_id = _technician_id,
      updated_at = clock_timestamp()
  WHERE id = _inspection_id
    AND workspace_id = _workspace_id
  RETURNING lead_technician_id INTO _assigned_id;

  RETURN _assigned_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.perito_unassign_inspection(
  _workspace_id uuid,
  _inspection_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid;
  _inspection_id_result uuid;
BEGIN
  _actor := private.perito_assert_workspace_write(_workspace_id);

  UPDATE public.perito_inspections
  SET lead_technician_id = NULL,
      updated_at = clock_timestamp()
  WHERE id = _inspection_id
    AND workspace_id = _workspace_id
  RETURNING id INTO _inspection_id_result;

  IF _inspection_id_result IS NULL THEN
    RAISE EXCEPTION 'Vistoria inexistente neste workspace'
      USING ERRCODE = '23503';
  END IF;

  RETURN _inspection_id_result;
END;
$function$;

REVOKE ALL ON FUNCTION private.perito_assign_inspection(uuid,uuid,uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.perito_unassign_inspection(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.perito_assign_inspection(uuid,uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.perito_unassign_inspection(uuid,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.perito_assign_inspection(
  _workspace_id uuid,
  _inspection_id uuid,
  _technician_id uuid
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.perito_assign_inspection(
    _workspace_id, _inspection_id, _technician_id
  );
$function$;

CREATE OR REPLACE FUNCTION public.perito_unassign_inspection(
  _workspace_id uuid,
  _inspection_id uuid
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.perito_unassign_inspection(
    _workspace_id, _inspection_id
  );
$function$;

REVOKE ALL ON FUNCTION public.perito_assign_inspection(uuid,uuid,uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.perito_unassign_inspection(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.perito_assign_inspection(uuid,uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.perito_unassign_inspection(uuid,uuid) TO authenticated;

COMMENT ON FUNCTION public.perito_assign_inspection(uuid,uuid,uuid) IS
  'Atribui uma vistoria a um utilizador do mesmo workspace; não concede permissões de leitura ou escrita.';
COMMENT ON FUNCTION public.perito_unassign_inspection(uuid,uuid) IS
  'Remove o técnico responsável por uma vistoria; não altera permissões do workspace.';

COMMIT;

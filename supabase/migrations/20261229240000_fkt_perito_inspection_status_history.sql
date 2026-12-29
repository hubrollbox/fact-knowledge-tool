-- FKT Vistoria: expose status history with a safe actor label.
BEGIN;

CREATE OR REPLACE FUNCTION public.perito_inspection_status_history(
  _workspace_id uuid,
  _inspection_id uuid
)
RETURNS TABLE (
  id uuid,
  from_status text,
  to_status text,
  changed_by uuid,
  changed_by_name text,
  changed_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT (
    private.workspace_can_read(_workspace_id)
    OR private.perito_user_can_read_inspection(_inspection_id, _workspace_id)
  ) THEN
    RAISE EXCEPTION 'Sem autorização para consultar o histórico desta vistoria'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT e.id,
         e.from_status,
         e.to_status,
         e.changed_by,
         COALESCE(NULLIF(pg_catalog.btrim(up.display_name), ''), 'Utilizador'),
         e.changed_at
  FROM public.perito_inspection_status_events e
  LEFT JOIN public.user_profiles up ON up.user_id = e.changed_by
  WHERE e.workspace_id = _workspace_id
    AND e.inspection_id = _inspection_id
  ORDER BY e.changed_at DESC;
END;
$function$;

REVOKE ALL ON FUNCTION public.perito_inspection_status_history(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.perito_inspection_status_history(uuid, uuid) TO authenticated;

COMMENT ON FUNCTION public.perito_inspection_status_history(uuid, uuid) IS
  'Consulta o histórico de estados da vistoria com nome de apresentação do autor, limitada a membros autorizados e ao técnico atribuído.';

COMMIT;

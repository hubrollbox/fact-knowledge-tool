-- FKT Vistoria: enforce the operational lifecycle with an optimistic state transition.
BEGIN;

CREATE OR REPLACE FUNCTION private.perito_transition_inspection_status(
  _workspace_id uuid,
  _inspection_id uuid,
  _expected_status text,
  _next_status text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _current_status text;
  _performed_at timestamptz;
BEGIN
  IF _actor IS NULL OR NOT (
    private.workspace_can_write(_workspace_id)
    OR private.perito_user_can_read_inspection(_inspection_id, _workspace_id)
  ) THEN
    RAISE EXCEPTION 'Apenas um membro autorizado do workspace ou o técnico atribuído pode alterar o estado da vistoria'
      USING ERRCODE = '42501';
  END IF;

  SELECT i.status, i.performed_at
    INTO _current_status, _performed_at
  FROM public.perito_inspections i
  WHERE i.id = _inspection_id
    AND i.workspace_id = _workspace_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Vistoria inexistente neste workspace'
      USING ERRCODE = '23503';
  END IF;

  IF _current_status IS DISTINCT FROM _expected_status THEN
    RAISE EXCEPTION 'O estado da vistoria foi alterado. Actualize a página antes de tentar novamente.'
      USING ERRCODE = '40001';
  END IF;

  IF NOT (
    (_current_status = 'planned' AND _next_status IN ('in_progress', 'cancelled'))
    OR (_current_status = 'in_progress' AND _next_status IN ('completed', 'cancelled'))
  ) THEN
    RAISE EXCEPTION 'Transição de estado não permitida.'
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.perito_inspections
  SET status = _next_status,
      performed_at = CASE
        WHEN _next_status = 'completed' THEN coalesce(performed_at, clock_timestamp())
        ELSE performed_at
      END,
      updated_at = clock_timestamp()
  WHERE id = _inspection_id
    AND workspace_id = _workspace_id;

  RETURN _next_status;
END;
$function$;

REVOKE ALL ON FUNCTION private.perito_transition_inspection_status(uuid,uuid,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.perito_transition_inspection_status(uuid,uuid,text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.perito_transition_inspection_status(
  _workspace_id uuid,
  _inspection_id uuid,
  _expected_status text,
  _next_status text
)
RETURNS text
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.perito_transition_inspection_status(
    _workspace_id, _inspection_id, _expected_status, _next_status
  );
$function$;

REVOKE ALL ON FUNCTION public.perito_transition_inspection_status(uuid,uuid,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.perito_transition_inspection_status(uuid,uuid,text,text) TO authenticated;

COMMENT ON FUNCTION public.perito_transition_inspection_status(uuid,uuid,text,text) IS
  'Aplica transições permitidas ao ciclo de vida da vistoria, validando o estado esperado sob bloqueio da linha.';

COMMIT;

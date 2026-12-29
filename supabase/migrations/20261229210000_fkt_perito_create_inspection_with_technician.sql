-- FKT Vistoria: create and assign an inspection in one database transaction.
BEGIN;

CREATE OR REPLACE FUNCTION private.perito_create_inspection_with_type_and_technician(
  _workspace_id uuid,
  _case_id uuid,
  _scheduled_at timestamptz,
  _methodology text,
  _limitations text,
  _property_id uuid,
  _inspection_type text,
  _technician_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _inspection_id uuid;
BEGIN
  _inspection_id := private.perito_create_inspection_with_type(
    _workspace_id,
    _case_id,
    _scheduled_at,
    _methodology,
    _limitations,
    _property_id,
    _inspection_type
  );

  IF _technician_id IS NOT NULL THEN
    PERFORM private.perito_assign_inspection(
      _workspace_id,
      _inspection_id,
      _technician_id
    );
  END IF;

  RETURN _inspection_id;
END;
$function$;

REVOKE ALL ON FUNCTION private.perito_create_inspection_with_type_and_technician(uuid,uuid,timestamptz,text,text,uuid,text,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.perito_create_inspection_with_type_and_technician(uuid,uuid,timestamptz,text,text,uuid,text,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.perito_create_inspection_with_type_and_technician(
  _workspace_id uuid,
  _case_id uuid,
  _scheduled_at timestamptz,
  _methodology text,
  _limitations text,
  _property_id uuid,
  _inspection_type text,
  _technician_id uuid
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.perito_create_inspection_with_type_and_technician(
    _workspace_id,
    _case_id,
    _scheduled_at,
    _methodology,
    _limitations,
    _property_id,
    _inspection_type,
    _technician_id
  );
$function$;

REVOKE ALL ON FUNCTION public.perito_create_inspection_with_type_and_technician(uuid,uuid,timestamptz,text,text,uuid,text,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.perito_create_inspection_with_type_and_technician(uuid,uuid,timestamptz,text,text,uuid,text,uuid) TO authenticated;

COMMENT ON FUNCTION public.perito_create_inspection_with_type_and_technician(uuid,uuid,timestamptz,text,text,uuid,text,uuid) IS
  'Cria uma vistoria e, opcionalmente, atribui o técnico na mesma transacção. A atribuição mantém as regras de autorização da RPC de atribuição.';

COMMIT;

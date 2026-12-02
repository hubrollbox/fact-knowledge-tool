-- FKT Perito phase 12b: atomically create and associate a property with a case.
BEGIN;

CREATE OR REPLACE FUNCTION private.perito_create_case_property(
  _workspace_id uuid,
  _case_id uuid,
  _address text,
  _postal_code text DEFAULT NULL,
  _locality text DEFAULT NULL,
  _property_type text DEFAULT 'unknown',
  _description text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid;
  _property_id uuid;
  _is_primary boolean;
BEGIN
  _actor := private.perito_assert_workspace_write(_workspace_id);

  IF NOT EXISTS (
    SELECT 1 FROM public.perito_cases c
    WHERE c.id = _case_id AND c.workspace_id = _workspace_id
  ) THEN
    RAISE EXCEPTION 'Processo inexistente neste workspace'
      USING ERRCODE = '23503';
  END IF;

  IF length(btrim(coalesce(_address, ''))) NOT BETWEEN 3 AND 300 THEN
    RAISE EXCEPTION 'A morada do imóvel é obrigatória e deve ser válida'
      USING ERRCODE = '22023';
  END IF;

  IF coalesce(_property_type, 'unknown') NOT IN
    ('residential', 'commercial', 'industrial', 'mixed', 'land', 'other', 'unknown') THEN
    RAISE EXCEPTION 'Tipo de imóvel inválido'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.perito_properties (
    workspace_id, address, postal_code, locality, property_type,
    description, created_by, created_at, updated_at
  ) VALUES (
    _workspace_id, btrim(_address), nullif(btrim(_postal_code), ''),
    nullif(btrim(_locality), ''), coalesce(_property_type, 'unknown'),
    nullif(btrim(_description), ''), _actor, clock_timestamp(), clock_timestamp()
  )
  RETURNING id INTO _property_id;

  SELECT NOT EXISTS (
    SELECT 1 FROM public.perito_case_properties cp
    WHERE cp.case_id = _case_id AND cp.is_primary
  ) INTO _is_primary;

  INSERT INTO public.perito_case_properties (
    workspace_id, case_id, property_id, is_primary, created_at
  ) VALUES (
    _workspace_id, _case_id, _property_id, _is_primary, clock_timestamp()
  );

  RETURN _property_id;
END;
$function$;

REVOKE ALL ON FUNCTION private.perito_create_case_property(uuid,uuid,text,text,text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.perito_create_case_property(uuid,uuid,text,text,text,text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.perito_create_case_property(
  _workspace_id uuid,
  _case_id uuid,
  _address text,
  _postal_code text DEFAULT NULL,
  _locality text DEFAULT NULL,
  _property_type text DEFAULT 'unknown',
  _description text DEFAULT NULL
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.perito_create_case_property(
    _workspace_id, _case_id, _address, _postal_code, _locality, _property_type, _description
  );
$function$;

REVOKE ALL ON FUNCTION public.perito_create_case_property(uuid,uuid,text,text,text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.perito_create_case_property(uuid,uuid,text,text,text,text,text) TO authenticated;

COMMENT ON FUNCTION public.perito_create_case_property(uuid,uuid,text,text,text,text,text) IS
  'Cria e associa um imóvel ao processo numa única transacção, com validação de workspace e módulo activo.';

COMMIT;

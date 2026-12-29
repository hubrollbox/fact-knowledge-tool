-- FKT Vistoria: preserve the professional-defined type of each inspection.
BEGIN;

ALTER TABLE public.perito_inspections
  ADD COLUMN inspection_type text;

COMMENT ON COLUMN public.perito_inspections.inspection_type IS
  'Tipo de vistoria definido pelo profissional; texto livre até existir catálogo validado.';

CREATE OR REPLACE FUNCTION private.perito_create_inspection_with_type(
  _workspace_id uuid,
  _case_id uuid,
  _scheduled_at timestamptz,
  _methodology text,
  _limitations text,
  _property_id uuid,
  _inspection_type text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _inspection_id uuid;
BEGIN
  IF _property_id IS NULL THEN
    RAISE EXCEPTION 'Seleccione o imóvel abrangido pela vistoria.'
      USING ERRCODE = '23502';
  END IF;

  IF length(btrim(coalesce(_inspection_type, ''))) NOT BETWEEN 1 AND 120 THEN
    RAISE EXCEPTION 'Indique o tipo de vistoria (máximo 120 caracteres).'
      USING ERRCODE = '22023';
  END IF;

  _inspection_id := private.perito_create_inspection(
    _workspace_id, _case_id, _scheduled_at, _methodology, _limitations, _property_id
  );

  UPDATE public.perito_inspections
  SET inspection_type = btrim(_inspection_type), updated_at = clock_timestamp()
  WHERE id = _inspection_id AND workspace_id = _workspace_id;

  RETURN _inspection_id;
END;
$function$;

REVOKE ALL ON FUNCTION private.perito_create_inspection_with_type(uuid,uuid,timestamptz,text,text,uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.perito_create_inspection_with_type(uuid,uuid,timestamptz,text,text,uuid,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.perito_create_inspection_with_type(
  _workspace_id uuid,
  _case_id uuid,
  _scheduled_at timestamptz,
  _methodology text,
  _limitations text,
  _property_id uuid,
  _inspection_type text
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.perito_create_inspection_with_type(
    _workspace_id, _case_id, _scheduled_at, _methodology, _limitations, _property_id, _inspection_type
  );
$function$;

REVOKE ALL ON FUNCTION public.perito_create_inspection_with_type(uuid,uuid,timestamptz,text,text,uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.perito_create_inspection_with_type(uuid,uuid,timestamptz,text,text,uuid,text) TO authenticated;

COMMIT;

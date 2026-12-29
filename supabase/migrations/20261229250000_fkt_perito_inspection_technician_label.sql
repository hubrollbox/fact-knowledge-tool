-- FKT Vistoria: return the assigned technician's display label without exposing profile data.
BEGIN;

CREATE OR REPLACE FUNCTION public.perito_inspection_technician_label(
  _workspace_id uuid,
  _inspection_id uuid
)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _technician_id uuid;
  _label text;
BEGIN
  IF auth.uid() IS NULL OR NOT (
    private.workspace_can_read(_workspace_id)
    OR private.perito_user_can_read_inspection(_inspection_id, _workspace_id)
  ) THEN
    RAISE EXCEPTION 'Sem autorização para consultar a atribuição desta vistoria'
      USING ERRCODE = '42501';
  END IF;

  SELECT i.lead_technician_id INTO _technician_id
  FROM public.perito_inspections i
  WHERE i.id = _inspection_id AND i.workspace_id = _workspace_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Vistoria inexistente neste workspace'
      USING ERRCODE = '23503';
  END IF;

  IF _technician_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT NULLIF(pg_catalog.btrim(up.display_name), '') INTO _label
  FROM public.user_profiles up
  WHERE up.user_id = _technician_id;

  RETURN COALESCE(_label, 'Técnico atribuído');
END;
$function$;

REVOKE ALL ON FUNCTION public.perito_inspection_technician_label(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.perito_inspection_technician_label(uuid, uuid) TO authenticated;

COMMENT ON FUNCTION public.perito_inspection_technician_label(uuid, uuid) IS
  'Devolve apenas o nome de apresentação do técnico atribuído a uma vistoria que o utilizador pode consultar.';

COMMIT;

-- FKT Perito phase 7: controlled inspection, area and observation creation.
BEGIN;

CREATE OR REPLACE FUNCTION private.perito_create_inspection(
  _workspace_id uuid,
  _case_id uuid,
  _scheduled_at timestamptz DEFAULT NULL,
  _methodology text DEFAULT NULL,
  _limitations text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid;
  _inspection_id uuid;
BEGIN
  _actor := private.perito_assert_workspace_write(_workspace_id);

  IF NOT EXISTS (
    SELECT 1 FROM public.perito_cases c
    WHERE c.id = _case_id AND c.workspace_id = _workspace_id
  ) THEN
    RAISE EXCEPTION 'Processo inexistente neste workspace'
      USING ERRCODE = '23503';
  END IF;

  INSERT INTO public.perito_inspections (
    workspace_id, case_id, status, scheduled_at, methodology,
    limitations, created_by, created_at, updated_at
  ) VALUES (
    _workspace_id, _case_id, 'planned', _scheduled_at,
    nullif(btrim(_methodology), ''), nullif(btrim(_limitations), ''),
    _actor, clock_timestamp(), clock_timestamp()
  )
  RETURNING id INTO _inspection_id;

  RETURN _inspection_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.perito_create_inspection_area(
  _workspace_id uuid,
  _inspection_id uuid,
  _name text,
  _area_type text DEFAULT 'other',
  _description text DEFAULT NULL,
  _parent_area_id uuid DEFAULT NULL,
  _sort_order integer DEFAULT 0
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid;
  _area_id uuid;
BEGIN
  _actor := private.perito_assert_workspace_write(_workspace_id);

  IF length(btrim(coalesce(_name, ''))) NOT BETWEEN 1 AND 160 THEN
    RAISE EXCEPTION 'O nome da zona ou divisão é obrigatório'
      USING ERRCODE = '22023';
  END IF;

  IF coalesce(_area_type, 'other') NOT IN
    ('interior', 'exterior', 'room', 'system', 'element', 'common_area', 'other') THEN
    RAISE EXCEPTION 'Tipo de zona inválido'
      USING ERRCODE = '22023';
  END IF;

  IF _sort_order < 0 THEN
    RAISE EXCEPTION 'A ordem não pode ser negativa'
      USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.perito_inspections i
    WHERE i.id = _inspection_id AND i.workspace_id = _workspace_id
  ) THEN
    RAISE EXCEPTION 'Vistoria inexistente neste workspace'
      USING ERRCODE = '23503';
  END IF;

  IF _parent_area_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.perito_inspection_areas a
    WHERE a.id = _parent_area_id
      AND a.workspace_id = _workspace_id
      AND a.inspection_id = _inspection_id
  ) THEN
    RAISE EXCEPTION 'A zona principal tem de pertencer à mesma vistoria'
      USING ERRCODE = '23503';
  END IF;

  INSERT INTO public.perito_inspection_areas (
    workspace_id, inspection_id, parent_area_id, name, area_type,
    description, sort_order, created_by, created_at, updated_at
  ) VALUES (
    _workspace_id, _inspection_id, _parent_area_id, btrim(_name),
    coalesce(_area_type, 'other'), nullif(btrim(_description), ''),
    coalesce(_sort_order, 0), _actor, clock_timestamp(), clock_timestamp()
  )
  RETURNING id INTO _area_id;

  RETURN _area_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.perito_create_observation(
  _workspace_id uuid,
  _inspection_id uuid,
  _title text,
  _description text,
  _area_id uuid DEFAULT NULL,
  _anomaly_type text DEFAULT NULL,
  _severity text DEFAULT 'not_assessed',
  _observed_at timestamptz DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid;
  _observation_id uuid;
BEGIN
  _actor := private.perito_assert_workspace_write(_workspace_id);

  IF length(btrim(coalesce(_title, ''))) NOT BETWEEN 2 AND 200
    OR length(btrim(coalesce(_description, ''))) NOT BETWEEN 2 AND 5000 THEN
    RAISE EXCEPTION 'O título e a descrição da observação são obrigatórios'
      USING ERRCODE = '22023';
  END IF;

  IF coalesce(_severity, 'not_assessed') NOT IN
    ('not_assessed', 'low', 'moderate', 'high', 'critical') THEN
    RAISE EXCEPTION 'Gravidade inválida'
      USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.perito_inspections i
    WHERE i.id = _inspection_id AND i.workspace_id = _workspace_id
  ) THEN
    RAISE EXCEPTION 'Vistoria inexistente neste workspace'
      USING ERRCODE = '23503';
  END IF;

  IF _area_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.perito_inspection_areas a
    WHERE a.id = _area_id
      AND a.workspace_id = _workspace_id
      AND a.inspection_id = _inspection_id
  ) THEN
    RAISE EXCEPTION 'A zona tem de pertencer à mesma vistoria'
      USING ERRCODE = '23503';
  END IF;

  INSERT INTO public.perito_observations (
    workspace_id, inspection_id, area_id, title, description,
    anomaly_type, severity, observed_at, created_by, created_at, updated_at
  ) VALUES (
    _workspace_id, _inspection_id, _area_id, btrim(_title), btrim(_description),
    nullif(btrim(_anomaly_type), ''), coalesce(_severity, 'not_assessed'),
    coalesce(_observed_at, clock_timestamp()), _actor, clock_timestamp(), clock_timestamp()
  )
  RETURNING id INTO _observation_id;

  RETURN _observation_id;
END;
$function$;

REVOKE ALL ON FUNCTION private.perito_create_inspection(uuid,uuid,timestamptz,text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.perito_create_inspection_area(uuid,uuid,text,text,text,uuid,integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.perito_create_observation(uuid,uuid,text,text,uuid,text,text,timestamptz) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION private.perito_create_inspection(uuid,uuid,timestamptz,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.perito_create_inspection_area(uuid,uuid,text,text,text,uuid,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION private.perito_create_observation(uuid,uuid,text,text,uuid,text,text,timestamptz) TO authenticated;

CREATE OR REPLACE FUNCTION public.perito_create_inspection(
  _workspace_id uuid,
  _case_id uuid,
  _scheduled_at timestamptz DEFAULT NULL,
  _methodology text DEFAULT NULL,
  _limitations text DEFAULT NULL
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.perito_create_inspection(
    _workspace_id, _case_id, _scheduled_at, _methodology, _limitations
  );
$function$;

CREATE OR REPLACE FUNCTION public.perito_create_inspection_area(
  _workspace_id uuid,
  _inspection_id uuid,
  _name text,
  _area_type text DEFAULT 'other',
  _description text DEFAULT NULL,
  _parent_area_id uuid DEFAULT NULL,
  _sort_order integer DEFAULT 0
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.perito_create_inspection_area(
    _workspace_id, _inspection_id, _name, _area_type, _description,
    _parent_area_id, _sort_order
  );
$function$;

CREATE OR REPLACE FUNCTION public.perito_create_observation(
  _workspace_id uuid,
  _inspection_id uuid,
  _title text,
  _description text,
  _area_id uuid DEFAULT NULL,
  _anomaly_type text DEFAULT NULL,
  _severity text DEFAULT 'not_assessed',
  _observed_at timestamptz DEFAULT NULL
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.perito_create_observation(
    _workspace_id, _inspection_id, _title, _description,
    _area_id, _anomaly_type, _severity, _observed_at
  );
$function$;

REVOKE ALL ON FUNCTION public.perito_create_inspection(uuid,uuid,timestamptz,text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.perito_create_inspection_area(uuid,uuid,text,text,text,uuid,integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.perito_create_observation(uuid,uuid,text,text,uuid,text,text,timestamptz) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.perito_create_inspection(uuid,uuid,timestamptz,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.perito_create_inspection_area(uuid,uuid,text,text,text,uuid,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.perito_create_observation(uuid,uuid,text,text,uuid,text,text,timestamptz) TO authenticated;

COMMENT ON FUNCTION public.perito_create_inspection(uuid,uuid,timestamptz,text,text) IS
  'Cria uma vistoria num processo do mesmo workspace; exige módulo activo e permissão de escrita.';
COMMENT ON FUNCTION public.perito_create_inspection_area(uuid,uuid,text,text,text,uuid,integer) IS
  'Cria uma zona ou elemento numa vistoria do mesmo workspace.';
COMMENT ON FUNCTION public.perito_create_observation(uuid,uuid,text,text,uuid,text,text,timestamptz) IS
  'Cria observação factual numa vistoria; zona opcional tem de pertencer à mesma vistoria.';

COMMIT;

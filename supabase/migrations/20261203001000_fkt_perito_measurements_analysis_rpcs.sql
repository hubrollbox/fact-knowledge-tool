-- FKT Perito phase 11: controlled measurement and technical analysis records.
BEGIN;

CREATE OR REPLACE FUNCTION private.perito_create_measurement(
  _workspace_id uuid,
  _observation_id uuid,
  _metric text,
  _measured_value numeric,
  _unit text,
  _method text DEFAULT NULL,
  _instrument text DEFAULT NULL,
  _measured_at timestamptz DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid;
  _measurement_id uuid;
BEGIN
  _actor := private.perito_assert_workspace_write(_workspace_id);

  IF length(btrim(coalesce(_metric, ''))) NOT BETWEEN 1 AND 120
    OR length(btrim(coalesce(_unit, ''))) NOT BETWEEN 1 AND 32
    OR _measured_value IS NULL
    OR _measured_value::text IN ('NaN', 'Infinity', '-Infinity') THEN
    RAISE EXCEPTION 'Parâmetro, valor ou unidade de medição inválidos'
      USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.perito_observations o
    WHERE o.id = _observation_id AND o.workspace_id = _workspace_id
  ) THEN
    RAISE EXCEPTION 'Observação inexistente neste workspace'
      USING ERRCODE = '23503';
  END IF;

  INSERT INTO public.perito_measurements (
    workspace_id, observation_id, metric, measured_value, unit,
    method, instrument, measured_at, recorded_by, created_at
  ) VALUES (
    _workspace_id, _observation_id, btrim(_metric), _measured_value,
    btrim(_unit), nullif(btrim(_method), ''), nullif(btrim(_instrument), ''),
    coalesce(_measured_at, clock_timestamp()), _actor, clock_timestamp()
  )
  RETURNING id INTO _measurement_id;

  RETURN _measurement_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.perito_create_analysis_entry(
  _workspace_id uuid,
  _observation_id uuid,
  _entry_type text,
  _content text,
  _rationale text DEFAULT NULL,
  _limitations text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid;
  _entry_id uuid;
BEGIN
  _actor := private.perito_assert_workspace_write(_workspace_id);

  IF _entry_type NOT IN ('hypothesis', 'analysis', 'conclusion', 'recommendation') THEN
    RAISE EXCEPTION 'Tipo de análise inválido'
      USING ERRCODE = '22023';
  END IF;

  IF length(btrim(coalesce(_content, ''))) NOT BETWEEN 2 AND 10000 THEN
    RAISE EXCEPTION 'O conteúdo técnico é obrigatório'
      USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.perito_observations o
    WHERE o.id = _observation_id AND o.workspace_id = _workspace_id
  ) THEN
    RAISE EXCEPTION 'Observação inexistente neste workspace'
      USING ERRCODE = '23503';
  END IF;

  INSERT INTO public.perito_analysis_entries (
    workspace_id, observation_id, entry_type, content,
    rationale, limitations, author_id, created_at
  ) VALUES (
    _workspace_id, _observation_id, _entry_type, btrim(_content),
    nullif(btrim(_rationale), ''), nullif(btrim(_limitations), ''),
    _actor, clock_timestamp()
  )
  RETURNING id INTO _entry_id;

  RETURN _entry_id;
END;
$function$;

REVOKE ALL ON FUNCTION private.perito_create_measurement(uuid,uuid,text,numeric,text,text,text,timestamptz) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.perito_create_analysis_entry(uuid,uuid,text,text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.perito_create_measurement(uuid,uuid,text,numeric,text,text,text,timestamptz) TO authenticated;
GRANT EXECUTE ON FUNCTION private.perito_create_analysis_entry(uuid,uuid,text,text,text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.perito_create_measurement(
  _workspace_id uuid,
  _observation_id uuid,
  _metric text,
  _measured_value numeric,
  _unit text,
  _method text DEFAULT NULL,
  _instrument text DEFAULT NULL,
  _measured_at timestamptz DEFAULT NULL
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.perito_create_measurement(
    _workspace_id, _observation_id, _metric, _measured_value, _unit,
    _method, _instrument, _measured_at
  );
$function$;

CREATE OR REPLACE FUNCTION public.perito_create_analysis_entry(
  _workspace_id uuid,
  _observation_id uuid,
  _entry_type text,
  _content text,
  _rationale text DEFAULT NULL,
  _limitations text DEFAULT NULL
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.perito_create_analysis_entry(
    _workspace_id, _observation_id, _entry_type, _content, _rationale, _limitations
  );
$function$;

REVOKE ALL ON FUNCTION public.perito_create_measurement(uuid,uuid,text,numeric,text,text,text,timestamptz) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.perito_create_analysis_entry(uuid,uuid,text,text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.perito_create_measurement(uuid,uuid,text,numeric,text,text,text,timestamptz) TO authenticated;
GRANT EXECUTE ON FUNCTION public.perito_create_analysis_entry(uuid,uuid,text,text,text,text) TO authenticated;

COMMENT ON FUNCTION public.perito_create_measurement(uuid,uuid,text,numeric,text,text,text,timestamptz) IS
  'Regista uma medição factual associada a observação, com autoria e permissões verificadas no servidor.';
COMMENT ON FUNCTION public.perito_create_analysis_entry(uuid,uuid,text,text,text,text) IS
  'Regista hipótese, análise, conclusão ou recomendação separadamente da observação factual.';

COMMIT;

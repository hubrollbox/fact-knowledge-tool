-- FKT Vistoria: freeze field capture after an inspection leaves in_progress.
BEGIN;

CREATE OR REPLACE FUNCTION private.perito_field_create_observation(
  _workspace_id uuid, _inspection_id uuid, _title text, _description text,
  _anomaly_type text DEFAULT NULL, _severity text DEFAULT 'not_assessed',
  _observed_at timestamptz DEFAULT NULL
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _observation_id uuid;
  _inspection_status text;
BEGIN
  IF _actor IS NULL OR NOT (
    private.workspace_can_write(_workspace_id)
    OR private.perito_user_can_read_inspection(_inspection_id, _workspace_id)
  ) THEN
    RAISE EXCEPTION 'A vistoria não está atribuída a esta conta' USING ERRCODE = '42501';
  END IF;

  SELECT i.status INTO _inspection_status
  FROM public.perito_inspections i
  WHERE i.id = _inspection_id AND i.workspace_id = _workspace_id
  FOR UPDATE;
  IF _inspection_status IS DISTINCT FROM 'in_progress' THEN
    RAISE EXCEPTION 'Só é possível registar observações numa vistoria em curso' USING ERRCODE = '55000';
  END IF;

  IF length(btrim(coalesce(_title, ''))) NOT BETWEEN 2 AND 200
    OR length(btrim(coalesce(_description, ''))) NOT BETWEEN 2 AND 5000 THEN
    RAISE EXCEPTION 'O título e a descrição da observação são obrigatórios' USING ERRCODE = '22023';
  END IF;
  IF coalesce(_severity, 'not_assessed') NOT IN ('not_assessed', 'low', 'moderate', 'high', 'critical') THEN
    RAISE EXCEPTION 'Gravidade inválida' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.perito_observations (
    workspace_id, inspection_id, area_id, title, description, anomaly_type,
    severity, observed_at, created_by, created_at, updated_at
  ) VALUES (
    _workspace_id, _inspection_id, NULL, btrim(_title), btrim(_description),
    nullif(btrim(_anomaly_type), ''), coalesce(_severity, 'not_assessed'),
    coalesce(_observed_at, clock_timestamp()), _actor, clock_timestamp(), clock_timestamp()
  ) RETURNING id INTO _observation_id;
  RETURN _observation_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.perito_field_create_measurement(
  _workspace_id uuid, _observation_id uuid, _metric text, _measured_value numeric,
  _unit text, _method text DEFAULT NULL, _instrument text DEFAULT NULL,
  _measured_at timestamptz DEFAULT NULL
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _measurement_id uuid;
  _inspection_status text;
BEGIN
  IF _actor IS NULL OR NOT (
    private.workspace_can_write(_workspace_id)
    OR private.perito_user_can_read_observation(_observation_id, _workspace_id)
  ) THEN
    RAISE EXCEPTION 'A observação não pertence a uma vistoria atribuída a esta conta' USING ERRCODE = '42501';
  END IF;

  SELECT i.status INTO _inspection_status
  FROM public.perito_observations o
  JOIN public.perito_inspections i ON i.id = o.inspection_id AND i.workspace_id = o.workspace_id
  WHERE o.id = _observation_id AND o.workspace_id = _workspace_id
  FOR UPDATE OF i;
  IF _inspection_status IS DISTINCT FROM 'in_progress' THEN
    RAISE EXCEPTION 'Só é possível registar medições numa vistoria em curso' USING ERRCODE = '55000';
  END IF;

  IF length(btrim(coalesce(_metric, ''))) NOT BETWEEN 1 AND 120
    OR length(btrim(coalesce(_unit, ''))) NOT BETWEEN 1 AND 32
    OR _measured_value IS NULL OR _measured_value::text IN ('NaN', 'Infinity', '-Infinity') THEN
    RAISE EXCEPTION 'Parâmetro, valor ou unidade de medição inválidos' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.perito_measurements (
    workspace_id, observation_id, metric, measured_value, unit, method, instrument, measured_at, recorded_by, created_at
  ) VALUES (
    _workspace_id, _observation_id, btrim(_metric), _measured_value, btrim(_unit),
    nullif(btrim(_method), ''), nullif(btrim(_instrument), ''),
    coalesce(_measured_at, clock_timestamp()), _actor, clock_timestamp()
  ) RETURNING id INTO _measurement_id;
  RETURN _measurement_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.perito_field_register_evidence(
  _workspace_id uuid, _observation_id uuid, _storage_path text, _media_type text,
  _caption text DEFAULT NULL, _captured_at timestamptz DEFAULT NULL,
  _checksum_sha256 text DEFAULT NULL
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _evidence_id uuid;
  _path record;
  _inspection_status text;
BEGIN
  IF _actor IS NULL OR NOT (
    private.workspace_can_write(_workspace_id)
    OR private.perito_user_can_read_observation(_observation_id, _workspace_id)
  ) THEN
    RAISE EXCEPTION 'A observação não pertence a uma vistoria atribuída a esta conta' USING ERRCODE = '42501';
  END IF;

  SELECT i.status INTO _inspection_status
  FROM public.perito_observations o
  JOIN public.perito_inspections i ON i.id = o.inspection_id AND i.workspace_id = o.workspace_id
  WHERE o.id = _observation_id AND o.workspace_id = _workspace_id
  FOR UPDATE OF i;
  IF _inspection_status IS DISTINCT FROM 'in_progress' THEN
    RAISE EXCEPTION 'Só é possível anexar evidência a uma vistoria em curso' USING ERRCODE = '55000';
  END IF;

  SELECT * INTO _path FROM private.perito_storage_path_parts(_storage_path);
  IF _path.workspace_id IS DISTINCT FROM _workspace_id OR _path.observation_id IS DISTINCT FROM _observation_id THEN
    RAISE EXCEPTION 'O caminho do ficheiro não corresponde à observação' USING ERRCODE = '22023';
  END IF;
  IF _media_type NOT IN ('image/jpeg', 'image/png', 'image/webp', 'application/pdf') THEN
    RAISE EXCEPTION 'Formato de evidência não permitido' USING ERRCODE = '22023';
  END IF;
  IF _checksum_sha256 IS NOT NULL AND _checksum_sha256 !~ '^[a-f0-9]{64}$' THEN
    RAISE EXCEPTION 'Checksum SHA-256 inválido' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM storage.objects so WHERE so.bucket_id = 'fkt-perito-evidence' AND so.name = _storage_path
  ) THEN
    RAISE EXCEPTION 'O ficheiro ainda não existe no armazenamento privado' USING ERRCODE = '23503';
  END IF;

  INSERT INTO public.perito_evidence (
    workspace_id, observation_id, storage_bucket, storage_path, media_type,
    caption, captured_at, checksum_sha256, uploaded_by, created_at
  ) VALUES (
    _workspace_id, _observation_id, 'fkt-perito-evidence', _storage_path, _media_type,
    nullif(btrim(_caption), ''), _captured_at, _checksum_sha256, _actor, clock_timestamp()
  ) RETURNING id INTO _evidence_id;
  RETURN _evidence_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fkt_vault_can_upload_perito_evidence(_workspace_id uuid, _observation_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND (private.workspace_can_write(_workspace_id)
      OR private.perito_user_can_read_observation(_observation_id, _workspace_id))
    AND EXISTS (
      SELECT 1
      FROM public.perito_observations o
      JOIN public.perito_inspections i ON i.id = o.inspection_id AND i.workspace_id = o.workspace_id
      JOIN public.workspace_modules wm ON wm.workspace_id = o.workspace_id
        AND wm.module_slug = 'perito' AND wm.is_active = true
      WHERE o.id = _observation_id AND o.workspace_id = _workspace_id AND i.status = 'in_progress'
    );
$function$;

COMMIT;

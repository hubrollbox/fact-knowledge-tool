-- Preserve the RPC contract across the production text column and the
-- repository's application_tipo enum schema.
-- The target column type is read from pg_catalog; no user input is interpolated.
CREATE OR REPLACE FUNCTION public.create_application_with_factos(
  _dossier_id uuid,
  _issue_id uuid,
  _rule_id uuid,
  _argumento text,
  _tipo text DEFAULT 'pro'::text,
  _facto_ids uuid[] DEFAULT '{}'::uuid[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _app_id uuid;
  _fid uuid;
  _tipo_column_type text;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.dossiers
    WHERE id = _dossier_id AND user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;

  IF _issue_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.issues
    WHERE id = _issue_id AND dossier_id = _dossier_id
  ) THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;

  IF _rule_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.rules
    WHERE id = _rule_id AND dossier_id = _dossier_id
  ) THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM unnest(COALESCE(_facto_ids, '{}'::uuid[])) f(id)
    WHERE NOT EXISTS (
      SELECT 1 FROM public.factos
      WHERE factos.id = f.id AND factos.dossier_id = _dossier_id
    )
  ) THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;

  IF _tipo IS NULL OR _tipo NOT IN ('pro', 'contra') THEN
    RAISE EXCEPTION 'Tipo de aplicação inválido' USING ERRCODE = '22023';
  END IF;

  SELECT pg_catalog.format_type(a.atttypid, a.atttypmod)
    INTO _tipo_column_type
  FROM pg_catalog.pg_attribute a
  WHERE a.attrelid = 'public.applications'::regclass
    AND a.attname = 'tipo'
    AND a.attnum > 0
    AND NOT a.attisdropped;

  IF _tipo_column_type IS NULL THEN
    RAISE EXCEPTION 'Não foi possível determinar o tipo da coluna applications.tipo';
  END IF;

  EXECUTE pg_catalog.format(
    'INSERT INTO public.applications (dossier_id, issue_id, rule_id, argumento, tipo)
     VALUES ($1, $2, $3, $4, $5::%s)
     RETURNING id',
    _tipo_column_type
  )
  INTO _app_id
  USING _dossier_id, _issue_id, _rule_id, _argumento, _tipo;

  FOREACH _fid IN ARRAY COALESCE(_facto_ids, '{}'::uuid[]) LOOP
    INSERT INTO public.application_factos (application_id, facto_id)
    VALUES (_app_id, _fid);
  END LOOP;

  RETURN _app_id;
END;
$function$;

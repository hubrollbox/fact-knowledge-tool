-- Security hardening for reviewed findings.
-- CI/review migration only. It is not applied to the remote Supabase project.

BEGIN;

-- Remove dynamic SQL while preserving both supported database schemas:
-- production may use text; the repository schema uses application_tipo.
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

  IF _tipo_column_type = 'text' THEN
    INSERT INTO public.applications (dossier_id, issue_id, rule_id, argumento, tipo)
    VALUES (_dossier_id, _issue_id, _rule_id, _argumento, _tipo)
    RETURNING id INTO _app_id;
  ELSIF _tipo_column_type IN ('application_tipo', 'public.application_tipo') THEN
    INSERT INTO public.applications (dossier_id, issue_id, rule_id, argumento, tipo)
    VALUES (_dossier_id, _issue_id, _rule_id, _argumento, _tipo::public.application_tipo)
    RETURNING id INTO _app_id;
  ELSE
    RAISE EXCEPTION 'Tipo não suportado para applications.tipo: %', _tipo_column_type;
  END IF;

  FOREACH _fid IN ARRAY COALESCE(_facto_ids, '{}'::uuid[]) LOOP
    INSERT INTO public.application_factos (application_id, facto_id)
    VALUES (_app_id, _fid);
  END LOOP;

  RETURN _app_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.create_application_with_factos(uuid, uuid, uuid, text, text, uuid[])
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_application_with_factos(uuid, uuid, uuid, text, text, uuid[])
  TO authenticated;

-- VAT definitions are global reference data (no workspace_id column).
-- A reader must be a global administrator or a member of at least one
-- workspace whose canonical module selector is 'obras'.
CREATE OR REPLACE FUNCTION private.obras_taxas_iva_can_read()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT public.is_fkt_global_admin()
    OR EXISTS (
      SELECT 1
      FROM public.workspaces w
      WHERE w.modulo = 'obras'
        AND private.workspace_can_read(w.id)
    );
$function$;

REVOKE ALL ON FUNCTION private.obras_taxas_iva_can_read()
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.obras_taxas_iva_can_read()
  TO authenticated;

DROP POLICY IF EXISTS obras_taxas_iva_read ON public.obras_taxas_iva;
CREATE POLICY obras_taxas_iva_read
  ON public.obras_taxas_iva
  FOR SELECT TO authenticated
  USING (private.obras_taxas_iva_can_read());

COMMIT;

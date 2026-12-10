-- FKT Inspect: create an audit and assign its creator atomically.
-- Local/CI only; do not apply remotely without explicit approval.

CREATE OR REPLACE FUNCTION private.inspect_create_audit_with_initial_assignment(
  _organisation_id uuid,
  _establishment_id uuid,
  _template_version_id uuid,
  _title text,
  _operator_identity_pending_reason text,
  _client_establishment_id uuid DEFAULT NULL,
  _scope_description text DEFAULT NULL,
  _planned_at timestamptz DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _client_id uuid;
  _audit_id uuid;
BEGIN
  IF _actor IS NULL THEN
    RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE = '42501';
  END IF;

  IF NOT private.inspect_can_create_audit(
    _organisation_id,_establishment_id,_template_version_id
  ) THEN
    RAISE EXCEPTION 'Sem permissão para criar auditorias neste estabelecimento'
      USING ERRCODE = '42501';
  END IF;

  IF length(btrim(coalesce(_title,''))) NOT BETWEEN 2 AND 180 THEN
    RAISE EXCEPTION 'O título deve ter entre 2 e 180 caracteres'
      USING ERRCODE = '22023';
  END IF;

  IF length(btrim(coalesce(_operator_identity_pending_reason,''))) NOT BETWEEN 3 AND 1000 THEN
    RAISE EXCEPTION 'A identificação pendente do operador exige uma justificação'
      USING ERRCODE = '22023';
  END IF;

  IF _client_establishment_id IS NOT NULL THEN
    SELECT ce.client_id
      INTO _client_id
    FROM public.inspect_client_establishments ce
    WHERE ce.id = _client_establishment_id
      AND ce.inspect_organisation_id = _organisation_id
      AND ce.establishment_id = _establishment_id
      AND ce.valid_from <= clock_timestamp()
      AND (ce.valid_until IS NULL OR ce.valid_until > clock_timestamp());

    IF NOT FOUND THEN
      RAISE EXCEPTION 'A relação cliente/estabelecimento não está activa neste estabelecimento'
        USING ERRCODE = '23503';
    END IF;
  END IF;

  INSERT INTO public.inspect_audits(
    inspect_organisation_id,establishment_id,contract_client_id,
    client_establishment_id,operator_identity_pending_reason,
    template_version_id,title,scope_description,planned_at
  ) VALUES (
    _organisation_id,_establishment_id,_client_id,
    _client_establishment_id,btrim(_operator_identity_pending_reason),
    _template_version_id,btrim(_title),nullif(btrim(coalesce(_scope_description,'')),''),_planned_at
  )
  RETURNING id INTO _audit_id;

  -- Any assignment failure aborts this function and rolls back the audit insert.
  PERFORM private.inspect_assign_audit_role(
    _audit_id,_actor,'auditor',clock_timestamp(),NULL,NULL
  );

  RETURN _audit_id;
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_create_audit_with_initial_assignment(
  uuid,uuid,uuid,text,text,uuid,text,timestamptz
) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.inspect_create_audit_with_initial_assignment(
  uuid,uuid,uuid,text,text,uuid,text,timestamptz
) TO authenticated;

CREATE OR REPLACE FUNCTION public.inspect_create_audit_with_initial_assignment(
  _organisation_id uuid,
  _establishment_id uuid,
  _template_version_id uuid,
  _title text,
  _operator_identity_pending_reason text,
  _client_establishment_id uuid DEFAULT NULL,
  _scope_description text DEFAULT NULL,
  _planned_at timestamptz DEFAULT NULL
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.inspect_create_audit_with_initial_assignment(
    _organisation_id,_establishment_id,_template_version_id,_title,
    _operator_identity_pending_reason,_client_establishment_id,
    _scope_description,_planned_at
  );
$function$;

REVOKE ALL ON FUNCTION public.inspect_create_audit_with_initial_assignment(
  uuid,uuid,uuid,text,text,uuid,text,timestamptz
) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_create_audit_with_initial_assignment(
  uuid,uuid,uuid,text,text,uuid,text,timestamptz
) TO authenticated;

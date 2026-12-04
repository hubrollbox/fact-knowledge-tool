-- FKT Inspect: create a nonconformity and its typed source atomically.
-- Repository/CI only. Do not apply to the remote project without explicit approval.

CREATE OR REPLACE FUNCTION public.inspect_create_nonconformity_from_source(
  _inspect_organisation_id uuid,
  _establishment_id uuid,
  _reference_code text,
  _title text,
  _description text,
  _severity_code text,
  _due_at timestamptz,
  _source_kind text,
  _source_record_id uuid,
  _link_note text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_actor_id uuid := (SELECT auth.uid());
  v_nonconformity_id uuid;
  v_source_audit_id uuid;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE = '42501';
  END IF;

  IF _source_record_id IS NULL THEN
    RAISE EXCEPTION 'É obrigatório seleccionar um registo de origem'
      USING ERRCODE = '22023';
  END IF;

  IF _source_kind IS NULL OR _source_kind NOT IN (
    'audit_result','monitoring_record','cleaning_record','receipt_item','lot_event'
  ) THEN
    RAISE EXCEPTION 'Tipo de origem inválido' USING ERRCODE = '22023';
  END IF;

  IF _source_kind = 'audit_result' THEN
    SELECT r.audit_id
      INTO v_source_audit_id
    FROM public.inspect_audit_results r
    JOIN public.inspect_audits a
      ON a.id = r.audit_id
     AND a.inspect_organisation_id = r.inspect_organisation_id
    WHERE r.id = _source_record_id
      AND r.inspect_organisation_id = _inspect_organisation_id
      AND a.establishment_id = _establishment_id
      AND r.result_status = 'non_compliant';

    IF v_source_audit_id IS NULL THEN
      RAISE EXCEPTION 'O resultado não conforme não pertence ao estabelecimento seleccionado'
        USING ERRCODE = '23503';
    END IF;
  END IF;

  INSERT INTO public.inspect_nonconformities (
    inspect_organisation_id,
    establishment_id,
    reference_code,
    title,
    description,
    severity_code,
    due_at
  ) VALUES (
    _inspect_organisation_id,
    _establishment_id,
    _reference_code,
    _title,
    _description,
    _severity_code,
    _due_at
  )
  RETURNING id INTO v_nonconformity_id;

  INSERT INTO public.inspect_nonconformity_sources (
    inspect_organisation_id,
    establishment_id,
    nonconformity_id,
    source_kind,
    source_audit_id,
    source_audit_result_id,
    source_monitoring_record_id,
    source_cleaning_record_id,
    source_receipt_item_id,
    source_lot_event_id,
    link_note
  ) VALUES (
    _inspect_organisation_id,
    _establishment_id,
    v_nonconformity_id,
    _source_kind,
    CASE WHEN _source_kind = 'audit_result' THEN v_source_audit_id END,
    CASE WHEN _source_kind = 'audit_result' THEN _source_record_id END,
    CASE WHEN _source_kind = 'monitoring_record' THEN _source_record_id END,
    CASE WHEN _source_kind = 'cleaning_record' THEN _source_record_id END,
    CASE WHEN _source_kind = 'receipt_item' THEN _source_record_id END,
    CASE WHEN _source_kind = 'lot_event' THEN _source_record_id END,
    _link_note
  );

  RETURN v_nonconformity_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.inspect_create_nonconformity_from_source(
  uuid,uuid,text,text,text,text,timestamptz,text,uuid,text
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.inspect_create_nonconformity_from_source(
  uuid,uuid,text,text,text,text,timestamptz,text,uuid,text
) TO authenticated;

COMMENT ON FUNCTION public.inspect_create_nonconformity_from_source(
  uuid,uuid,text,text,text,text,timestamptz,text,uuid,text
) IS
  'Cria uma NC e a sua origem tipada numa única transacção, respeitando os privilégios e RLS do utilizador autenticado.';

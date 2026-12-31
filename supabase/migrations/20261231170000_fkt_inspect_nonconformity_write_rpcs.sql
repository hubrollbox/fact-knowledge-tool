-- FKT Inspect: centralise nonconformity evidence/action writes behind authorised RPCs.
-- Local/CI only. Do not apply to the remote Supabase project without explicit approval.

CREATE OR REPLACE FUNCTION public.inspect_link_nonconformity_evidence(
  _nonconformity_id uuid, _source_kind text, _evidence_id uuid, _link_note text DEFAULT NULL
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _nc public.inspect_nonconformities%ROWTYPE;
  _link_id uuid;
BEGIN
  IF _actor IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501'; END IF;
  IF _source_kind NOT IN ('audit_evidence','operational_evidence') OR _evidence_id IS NULL
    OR (_link_note IS NOT NULL AND length(_link_note)>2000) THEN
    RAISE EXCEPTION 'Evidência ou nota inválida' USING ERRCODE='22023';
  END IF;
  SELECT * INTO _nc FROM public.inspect_nonconformities WHERE id=_nonconformity_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Não conformidade inexistente' USING ERRCODE='P0002'; END IF;
  IF _nc.status IN ('closed','cancelled') THEN
    RAISE EXCEPTION 'A não conformidade não aceita novas evidências' USING ERRCODE='check_violation';
  END IF;
  IF NOT private.inspect_has_active_establishment_role(
    _nc.inspect_organisation_id,_nc.establishment_id,ARRAY['manager','haccp_responsible']::text[]
  ) THEN RAISE EXCEPTION 'Sem autorização para associar evidências' USING ERRCODE='42501'; END IF;
  IF _source_kind='audit_evidence' AND NOT EXISTS (
    SELECT 1 FROM public.inspect_audit_evidence e WHERE e.id=_evidence_id
      AND e.inspect_organisation_id=_nc.inspect_organisation_id AND e.establishment_id=_nc.establishment_id
  ) THEN RAISE EXCEPTION 'Evidência de auditoria fora do âmbito da não conformidade' USING ERRCODE='42501';
  ELSIF _source_kind='operational_evidence' AND NOT EXISTS (
    SELECT 1 FROM public.inspect_record_evidence e WHERE e.id=_evidence_id
      AND e.inspect_organisation_id=_nc.inspect_organisation_id AND e.establishment_id=_nc.establishment_id
  ) THEN RAISE EXCEPTION 'Evidência operacional fora do âmbito da não conformidade' USING ERRCODE='42501';
  END IF;
  INSERT INTO public.inspect_nonconformity_evidence(
    inspect_organisation_id,establishment_id,nonconformity_id,source_kind,
    audit_evidence_id,record_evidence_id,link_note
  ) VALUES (
    _nc.inspect_organisation_id,_nc.establishment_id,_nc.id,_source_kind,
    CASE WHEN _source_kind='audit_evidence' THEN _evidence_id ELSE NULL END,
    CASE WHEN _source_kind='operational_evidence' THEN _evidence_id ELSE NULL END,
    NULLIF(btrim(_link_note),'')
  ) RETURNING id INTO _link_id;
  RETURN _link_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.inspect_create_nonconformity_action(
  _nonconformity_id uuid, _action_type text, _title text, _description text,
  _responsible_user_id uuid, _due_at timestamptz DEFAULT NULL
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _nc public.inspect_nonconformities%ROWTYPE;
  _action_id uuid;
BEGIN
  IF _actor IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501'; END IF;
  IF _action_type NOT IN ('containment','cause_analysis','corrective','preventive')
    OR length(btrim(coalesce(_title,''))) NOT BETWEEN 3 AND 240
    OR length(btrim(coalesce(_description,''))) NOT BETWEEN 3 AND 5000
    OR _responsible_user_id IS NULL THEN
    RAISE EXCEPTION 'Dados da acção inválidos' USING ERRCODE='22023';
  END IF;
  SELECT * INTO _nc FROM public.inspect_nonconformities WHERE id=_nonconformity_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Não conformidade inexistente' USING ERRCODE='P0002'; END IF;
  IF _nc.status IN ('closed','cancelled') THEN
    RAISE EXCEPTION 'A não conformidade não aceita novas acções' USING ERRCODE='check_violation';
  END IF;
  IF NOT private.inspect_has_active_establishment_role(
    _nc.inspect_organisation_id,_nc.establishment_id,ARRAY['manager','haccp_responsible']::text[]
  ) THEN RAISE EXCEPTION 'Só manager/responsável HACCP pode atribuir acções' USING ERRCODE='42501'; END IF;
  INSERT INTO public.inspect_nonconformity_actions(
    inspect_organisation_id,establishment_id,nonconformity_id,action_type,
    title,description,responsible_user_id,due_at
  ) VALUES (
    _nc.inspect_organisation_id,_nc.establishment_id,_nc.id,_action_type,
    btrim(_title),btrim(_description),_responsible_user_id,_due_at
  ) RETURNING id INTO _action_id;
  RETURN _action_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.inspect_complete_nonconformity_action(
  _action_id uuid, _completion_note text
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _action public.inspect_nonconformity_actions%ROWTYPE;
BEGIN
  IF _actor IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501'; END IF;
  IF length(btrim(coalesce(_completion_note,''))) NOT BETWEEN 3 AND 3000 THEN
    RAISE EXCEPTION 'A conclusão exige nota de execução' USING ERRCODE='22023';
  END IF;
  SELECT * INTO _action FROM public.inspect_nonconformity_actions WHERE id=_action_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Acção inexistente' USING ERRCODE='P0002'; END IF;
  IF NOT (_actor=_action.responsible_user_id OR private.inspect_has_active_establishment_role(
    _action.inspect_organisation_id,_action.establishment_id,ARRAY['manager','haccp_responsible']::text[]
  )) THEN RAISE EXCEPTION 'Sem autorização para concluir esta acção' USING ERRCODE='42501'; END IF;
  UPDATE public.inspect_nonconformity_actions
  SET status='completed',completion_note=btrim(_completion_note)
  WHERE id=_action_id AND status IN ('planned','in_progress');
  IF NOT FOUND THEN RAISE EXCEPTION 'A acção não está num estado que permita conclusão' USING ERRCODE='check_violation'; END IF;
  RETURN _action_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.inspect_link_nonconformity_evidence(uuid,text,uuid,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.inspect_create_nonconformity_action(uuid,text,text,text,uuid,timestamptz) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.inspect_complete_nonconformity_action(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_link_nonconformity_evidence(uuid,text,uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.inspect_create_nonconformity_action(uuid,text,text,text,uuid,timestamptz) TO authenticated;
GRANT EXECUTE ON FUNCTION public.inspect_complete_nonconformity_action(uuid,text) TO authenticated;

REVOKE ALL PRIVILEGES ON TABLE public.inspect_nonconformity_evidence FROM authenticated;
REVOKE INSERT,UPDATE,DELETE ON TABLE public.inspect_nonconformity_actions FROM authenticated;
REVOKE INSERT (inspect_organisation_id,establishment_id,nonconformity_id,action_type,title,description,responsible_user_id,due_at)
  ON public.inspect_nonconformity_actions FROM authenticated;
REVOKE UPDATE (status,completion_note) ON public.inspect_nonconformity_actions FROM authenticated;

-- Remove any legacy column-level INSERT/UPDATE grants as well as table grants.
DO $block$
DECLARE
  _table text;
  _columns text;
BEGIN
  FOREACH _table IN ARRAY ARRAY['inspect_nonconformity_evidence','inspect_nonconformity_actions'] LOOP
    SELECT string_agg(format('%I',attname),',')
      INTO _columns
      FROM pg_attribute
      WHERE attrelid=format('public.%I',_table)::regclass
        AND attnum>0 AND NOT attisdropped;
    IF _columns IS NOT NULL THEN
      EXECUTE format(
        'REVOKE INSERT (%1$s), UPDATE (%1$s) ON TABLE public.%2$I FROM authenticated',
        _columns,_table
      );
    END IF;
  END LOOP;
END;
$block$;

GRANT SELECT ON public.inspect_nonconformity_evidence,public.inspect_nonconformity_actions TO authenticated;

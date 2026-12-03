-- FKT Inspect: append-only amendments to immutable audit submissions.
-- A correction creates a new submission; the original snapshot is never rewritten.
-- Local/CI only. Do not apply remotely without explicit approval.

ALTER TABLE public.inspect_audit_submissions
  ADD COLUMN submission_kind text NOT NULL DEFAULT 'original',
  ADD COLUMN previous_submission_id uuid NULL,
  ADD COLUMN amendment_reason text NULL;

ALTER TABLE public.inspect_audit_submissions
  ADD CONSTRAINT inspect_audit_submissions_kind_check
  CHECK (
    (submission_kind='original'
      AND submission_number=1
      AND previous_submission_id IS NULL
      AND amendment_reason IS NULL)
    OR
    (submission_kind='amendment'
      AND submission_number>1
      AND previous_submission_id IS NOT NULL
      AND length(btrim(coalesce(amendment_reason,''))) BETWEEN 3 AND 2000)
  ),
  ADD CONSTRAINT inspect_audit_submissions_previous_scope_fk
  FOREIGN KEY (previous_submission_id,audit_id,inspect_organisation_id)
  REFERENCES public.inspect_audit_submissions(id,audit_id,inspect_organisation_id)
  ON DELETE RESTRICT;

CREATE UNIQUE INDEX inspect_audit_submissions_one_original_idx
  ON public.inspect_audit_submissions(audit_id)
  WHERE submission_kind='original';

CREATE UNIQUE INDEX inspect_audit_submissions_one_amendment_child_idx
  ON public.inspect_audit_submissions(previous_submission_id)
  WHERE previous_submission_id IS NOT NULL;

ALTER TABLE public.inspect_audit_evidence
  ADD CONSTRAINT inspect_audit_evidence_id_audit_org_unique
  UNIQUE (id,audit_id,inspect_organisation_id);

CREATE TABLE public.inspect_audit_submission_amendment_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  audit_id uuid NOT NULL,
  template_version_id uuid NOT NULL,
  submission_id uuid NOT NULL,
  criterion_id uuid NULL,
  evidence_id uuid NULL,
  item_kind text NOT NULL CHECK (item_kind IN (
    'result_correction','clarification','additional_evidence'
  )),
  previous_value jsonb NOT NULL DEFAULT '{}'::jsonb,
  amended_value jsonb NOT NULL,
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 3 AND 2000),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  CONSTRAINT inspect_audit_submission_amendment_items_submission_fk
    FOREIGN KEY (submission_id,audit_id,inspect_organisation_id)
    REFERENCES public.inspect_audit_submissions(id,audit_id,inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_audit_submission_amendment_items_audit_fk
    FOREIGN KEY (audit_id,inspect_organisation_id,template_version_id)
    REFERENCES public.inspect_audits(id,inspect_organisation_id,template_version_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_audit_submission_amendment_items_criterion_fk
    FOREIGN KEY (criterion_id,template_version_id,inspect_organisation_id)
    REFERENCES public.inspect_audit_criteria(id,template_version_id,inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_audit_submission_amendment_items_evidence_fk
    FOREIGN KEY (evidence_id,audit_id,inspect_organisation_id)
    REFERENCES public.inspect_audit_evidence(id,audit_id,inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_audit_submission_amendment_items_kind_check
    CHECK (
      (item_kind='result_correction' AND criterion_id IS NOT NULL AND evidence_id IS NULL)
      OR (item_kind='clarification' AND evidence_id IS NULL)
      OR (item_kind='additional_evidence' AND evidence_id IS NOT NULL)
    )
);

CREATE INDEX inspect_audit_submission_amendment_items_submission_idx
  ON public.inspect_audit_submission_amendment_items(submission_id,created_at,id);
CREATE UNIQUE INDEX inspect_audit_submission_amendment_items_result_once_idx
  ON public.inspect_audit_submission_amendment_items(submission_id,criterion_id)
  WHERE item_kind='result_correction';
CREATE UNIQUE INDEX inspect_audit_submission_amendment_items_evidence_once_idx
  ON public.inspect_audit_submission_amendment_items(submission_id,evidence_id)
  WHERE item_kind='additional_evidence';

CREATE TABLE public.inspect_audit_submission_amendment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  audit_id uuid NOT NULL,
  previous_submission_id uuid NOT NULL,
  new_submission_id uuid NOT NULL,
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 3 AND 2000),
  transaction_id bigint NOT NULL DEFAULT txid_current(),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT inspect_audit_submission_amendment_events_previous_fk
    FOREIGN KEY (previous_submission_id,audit_id,inspect_organisation_id)
    REFERENCES public.inspect_audit_submissions(id,audit_id,inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_audit_submission_amendment_events_new_fk
    FOREIGN KEY (new_submission_id,audit_id,inspect_organisation_id)
    REFERENCES public.inspect_audit_submissions(id,audit_id,inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_audit_submission_amendment_events_new_unique
    UNIQUE (new_submission_id),
  CONSTRAINT inspect_audit_submission_amendment_events_distinct_check
    CHECK (previous_submission_id<>new_submission_id)
);

CREATE INDEX inspect_audit_submission_amendment_events_history_idx
  ON public.inspect_audit_submission_amendment_events(audit_id,created_at DESC);

ALTER TABLE public.inspect_audit_submission_amendment_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_audit_submission_amendment_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE
  public.inspect_audit_submission_amendment_items,
  public.inspect_audit_submission_amendment_events
FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE
  public.inspect_audit_submission_amendment_items,
  public.inspect_audit_submission_amendment_events
TO authenticated;

CREATE POLICY inspect_audit_submission_amendment_items_select_assigned
  ON public.inspect_audit_submission_amendment_items FOR SELECT TO authenticated
  USING (private.inspect_has_active_audit_assignment(
    audit_id,ARRAY['auditor','reviewer','observer']
  ));

CREATE POLICY inspect_audit_submission_amendment_events_select_assigned
  ON public.inspect_audit_submission_amendment_events FOR SELECT TO authenticated
  USING (private.inspect_has_active_audit_assignment(
    audit_id,ARRAY['auditor','reviewer','observer']
  ));

CREATE OR REPLACE FUNCTION private.inspect_guard_audit_amendment_immutable()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'As adendas são imutáveis; crie uma nova adenda para corrigir'
    USING ERRCODE='check_violation';
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_guard_audit_amendment_immutable()
  FROM PUBLIC,anon,authenticated;

CREATE TRIGGER inspect_audit_submission_amendment_items_immutable
  BEFORE UPDATE OR DELETE ON public.inspect_audit_submission_amendment_items
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_audit_amendment_immutable();

CREATE TRIGGER inspect_audit_submission_amendment_events_immutable
  BEFORE UPDATE OR DELETE ON public.inspect_audit_submission_amendment_events
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_audit_amendment_immutable();

CREATE OR REPLACE FUNCTION private.inspect_amend_audit_submission(
  _audit_id uuid,
  _expected_previous_submission_id uuid,
  _reason text,
  _items jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _audit public.inspect_audits%ROWTYPE;
  _previous public.inspect_audit_submissions%ROWTYPE;
  _new_submission_id uuid;
  _submission_number integer;
  _item jsonb;
  _kind text;
  _criterion_id uuid;
  _evidence_id uuid;
  _item_reason text;
  _amended_input jsonb;
  _previous_value jsonb;
  _amended_value jsonb;
  _evidence_value jsonb;
  _normalised_items jsonb := '[]'::jsonb;
  _effective_snapshot jsonb;
  _effective_results jsonb;
  _effective_evidence jsonb;
  _effective_clarifications jsonb;
  _snapshot jsonb;
  _snapshot_hash text;
  _amended_at timestamptz := clock_timestamp();
  _seen_criteria uuid[] := ARRAY[]::uuid[];
  _seen_evidence uuid[] := ARRAY[]::uuid[];
BEGIN
  IF _actor IS NULL THEN
    RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501';
  END IF;
  IF length(btrim(coalesce(_reason,''))) NOT BETWEEN 3 AND 2000 THEN
    RAISE EXCEPTION 'O motivo global da adenda deve ter entre 3 e 2000 caracteres'
      USING ERRCODE='22023';
  END IF;
  IF jsonb_typeof(_items) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'A adenda exige uma lista de itens'
      USING ERRCODE='22023';
  END IF;
  IF jsonb_array_length(_items) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'A adenda exige entre 1 e 100 itens'
      USING ERRCODE='22023';
  END IF;

  SELECT * INTO _audit
  FROM public.inspect_audits a
  WHERE a.id=_audit_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Auditoria inexistente' USING ERRCODE='P0002';
  END IF;
  IF _audit.status NOT IN ('submitted','closed') THEN
    RAISE EXCEPTION 'Só é possível adendar uma auditoria submetida ou fechada'
      USING ERRCODE='check_violation';
  END IF;
  IF NOT private.inspect_is_audit_workspace_manager(_audit_id) THEN
    RAISE EXCEPTION 'Só owner/admin da organização pode emitir uma adenda'
      USING ERRCODE='42501';
  END IF;

  SELECT * INTO _previous
  FROM public.inspect_audit_submissions s
  WHERE s.audit_id=_audit_id
  ORDER BY s.submission_number DESC
  LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'A auditoria ainda não tem submissão original'
      USING ERRCODE='check_violation';
  END IF;
  IF _previous.id IS DISTINCT FROM _expected_previous_submission_id THEN
    RAISE EXCEPTION 'A submissão anterior mudou; recarregue antes de adendar'
      USING ERRCODE='40001';
  END IF;

  _submission_number := _previous.submission_number + 1;
  _effective_snapshot := coalesce(_previous.snapshot->'effective_snapshot',_previous.snapshot);
  _effective_results := coalesce(_effective_snapshot->'results','[]'::jsonb);
  _effective_evidence := coalesce(_effective_snapshot->'evidence','[]'::jsonb);
  _effective_clarifications := coalesce(_effective_snapshot->'clarifications','[]'::jsonb);

  FOR _item IN SELECT value FROM jsonb_array_elements(_items)
  LOOP
    IF jsonb_typeof(_item) IS DISTINCT FROM 'object' THEN
      RAISE EXCEPTION 'Estrutura de item de adenda inválida'
        USING ERRCODE='22023';
    END IF;
    IF (_item - ARRAY['item_kind','criterion_id','evidence_id','amended_value','reason']) <> '{}'::jsonb THEN
      RAISE EXCEPTION 'O item contém campos não reconhecidos'
        USING ERRCODE='22023';
    END IF;

    _kind := _item->>'item_kind';
    _item_reason := btrim(coalesce(_item->>'reason',''));
    _amended_input := _item->'amended_value';
    _criterion_id := NULL;
    _evidence_id := NULL;
    _previous_value := '{}'::jsonb;
    _amended_value := _amended_input;
    _evidence_value := NULL;

    IF _item ? 'criterion_id' AND nullif(_item->>'criterion_id','') IS NOT NULL THEN
      BEGIN
        _criterion_id := (_item->>'criterion_id')::uuid;
      EXCEPTION WHEN invalid_text_representation THEN
        RAISE EXCEPTION 'Identificador de critério inválido' USING ERRCODE='22023';
      END;
      IF NOT EXISTS (
        SELECT 1 FROM public.inspect_audit_criteria c
        WHERE c.id=_criterion_id
          AND c.template_version_id=_audit.template_version_id
          AND c.inspect_organisation_id=_audit.inspect_organisation_id
      ) THEN
        RAISE EXCEPTION 'O critério não pertence à versão desta auditoria'
          USING ERRCODE='23503';
      END IF;
    END IF;

    IF _item ? 'evidence_id' AND nullif(_item->>'evidence_id','') IS NOT NULL THEN
      BEGIN
        _evidence_id := (_item->>'evidence_id')::uuid;
      EXCEPTION WHEN invalid_text_representation THEN
        RAISE EXCEPTION 'Identificador de evidência inválido' USING ERRCODE='22023';
      END;
    END IF;

    IF jsonb_typeof(_item->'reason') IS DISTINCT FROM 'string'
      OR length(_item_reason) NOT BETWEEN 3 AND 2000
      OR jsonb_typeof(_amended_input) IS DISTINCT FROM 'object' THEN
      RAISE EXCEPTION 'Cada item exige conteúdo e motivo entre 3 e 2000 caracteres'
        USING ERRCODE='22023';
    END IF;

    IF _kind='result_correction' THEN
      IF _criterion_id IS NULL OR _evidence_id IS NOT NULL
        OR (_amended_input - ARRAY['status','observation','justification']) <> '{}'::jsonb
        OR NOT (_amended_input ? 'status') THEN
        RAISE EXCEPTION 'Correcção de resultado inválida'
          USING ERRCODE='22023';
      END IF;
      IF _criterion_id = ANY(_seen_criteria) THEN
        RAISE EXCEPTION 'O mesmo critério não pode ser corrigido duas vezes na mesma adenda'
          USING ERRCODE='22023';
      END IF;
      _seen_criteria := array_append(_seen_criteria,_criterion_id);

      SELECT x.value->'result' INTO _previous_value
      FROM jsonb_array_elements(_effective_results) AS x(value)
      WHERE x.value->'criterion'->>'id'=_criterion_id::text;
      IF _previous_value IS NULL OR _previous_value='null'::jsonb THEN
        RAISE EXCEPTION 'O critério não consta da submissão anterior'
          USING ERRCODE='23503';
      END IF;

      _amended_value := _previous_value || _amended_input || jsonb_build_object('updated_at',_amended_at,'updated_by',_actor);
      IF _amended_value->>'status' IS NULL
        OR _amended_value->>'status' NOT IN ('compliant','non_compliant','not_applicable','not_verified') THEN
        RAISE EXCEPTION 'Estado de resultado inválido'
          USING ERRCODE='22023';
      END IF;
      IF (jsonb_typeof(_amended_value->'observation') IS DISTINCT FROM 'string'
          AND jsonb_typeof(_amended_value->'observation') IS DISTINCT FROM 'null')
        OR (jsonb_typeof(_amended_value->'justification') IS DISTINCT FROM 'string'
          AND jsonb_typeof(_amended_value->'justification') IS DISTINCT FROM 'null')
        OR length(coalesce(_amended_value->>'observation',''))>10000
        OR length(coalesce(_amended_value->>'justification',''))>2000 THEN
        RAISE EXCEPTION 'Texto do resultado inválido'
          USING ERRCODE='22023';
      END IF;
      IF _amended_value->>'status' IN ('not_applicable','not_verified')
        AND length(btrim(coalesce(_amended_value->>'justification',''))) NOT BETWEEN 3 AND 2000 THEN
        RAISE EXCEPTION 'A justificação é obrigatória para este estado'
          USING ERRCODE='22023';
      END IF;

      SELECT coalesce(jsonb_agg(
        CASE WHEN element->'criterion'->>'id'=_criterion_id::text
          THEN jsonb_set(element,'{result}',_amended_value,true)
          ELSE element END
        ORDER BY ordinality
      ),'[]'::jsonb)
      INTO _effective_results
      FROM jsonb_array_elements(_effective_results) WITH ORDINALITY AS x(element,ordinality);

    ELSIF _kind='clarification' THEN
      IF _evidence_id IS NOT NULL
        OR (_amended_input - ARRAY['text']) <> '{}'::jsonb
        OR jsonb_typeof(_amended_input->'text') IS DISTINCT FROM 'string'
        OR length(btrim(coalesce(_amended_input->>'text',''))) NOT BETWEEN 3 AND 10000 THEN
        RAISE EXCEPTION 'Esclarecimento inválido'
          USING ERRCODE='22023';
      END IF;
      _amended_value := jsonb_build_object('text',btrim(_amended_input->>'text'));
      _effective_clarifications := _effective_clarifications || jsonb_build_array(
        jsonb_build_object('criterion_id',_criterion_id,'text',_amended_value->>'text','reason',_item_reason)
      );

    ELSIF _kind='additional_evidence' THEN
      IF _evidence_id IS NULL OR _amended_input <> '{}'::jsonb THEN
        RAISE EXCEPTION 'A referência a evidência exige evidence_id'
          USING ERRCODE='22023';
      END IF;
      IF _evidence_id = ANY(_seen_evidence)
        OR EXISTS (
          SELECT 1 FROM jsonb_array_elements(_effective_evidence) AS x(value)
          WHERE x.value->>'id'=_evidence_id::text
        ) THEN
        RAISE EXCEPTION 'A evidência já consta da cadeia de submissões'
          USING ERRCODE='22023';
      END IF;
      _seen_evidence := array_append(_seen_evidence,_evidence_id);

      SELECT jsonb_build_object(
        'id',e.id,'kind',e.evidence_kind,'original_name',e.original_name,
        'mime_type',e.mime_type,'size_bytes',e.size_bytes,
        'uploaded_at',e.uploaded_at,'uploaded_by',e.uploaded_by
      ) INTO _evidence_value
      FROM public.inspect_audit_evidence e
      WHERE e.id=_evidence_id
        AND e.audit_id=_audit_id
        AND e.inspect_organisation_id=_audit.inspect_organisation_id;
      IF _evidence_value IS NULL THEN
        RAISE EXCEPTION 'A evidência não pertence a esta auditoria'
          USING ERRCODE='23503';
      END IF;
      _previous_value := '{}'::jsonb;
      _amended_value := _evidence_value;
      _effective_evidence := _effective_evidence || jsonb_build_array(_evidence_value);

    ELSE
      RAISE EXCEPTION 'Tipo de adenda inválido'
        USING ERRCODE='22023';
    END IF;

    _normalised_items := _normalised_items || jsonb_build_array(jsonb_build_object(
      'item_kind',_kind,'criterion_id',_criterion_id,'evidence_id',_evidence_id,
      'previous_value',_previous_value,'amended_value',_amended_value,'reason',_item_reason
    ));
  END LOOP;

  _effective_snapshot := jsonb_set(_effective_snapshot,'{results}',_effective_results,true);
  _effective_snapshot := jsonb_set(_effective_snapshot,'{evidence}',_effective_evidence,true);
  _effective_snapshot := jsonb_set(_effective_snapshot,'{clarifications}',_effective_clarifications,true);

  _snapshot := jsonb_build_object(
    'schema_version',2,
    'audit',_effective_snapshot->'audit',
    'template',_effective_snapshot->'template',
    'submission_number',_submission_number,
    'amended_at',_amended_at,
    'amended_by',_actor,
    'previous_submission',jsonb_build_object(
      'id',_previous.id,'submission_number',_previous.submission_number,
      'snapshot_hash',_previous.snapshot_hash
    ),
    'previous_effective_snapshot',coalesce(_previous.snapshot->'effective_snapshot',_previous.snapshot),
    'amendment_reason',btrim(_reason),
    'amendments',_normalised_items,
    'effective_snapshot',_effective_snapshot
  );

  _snapshot_hash := encode(
    extensions.digest(convert_to(_snapshot::text,'UTF8'),'sha256'),'hex'
  );

  INSERT INTO public.inspect_audit_submissions(
    inspect_organisation_id,establishment_id,audit_id,submission_number,
    snapshot_schema_version,snapshot,snapshot_hash,submitted_at,submitted_by,
    submission_kind,previous_submission_id,amendment_reason
  ) VALUES (
    _audit.inspect_organisation_id,_audit.establishment_id,_audit.id,_submission_number,
    2,_snapshot,_snapshot_hash,_amended_at,_actor,
    'amendment',_previous.id,btrim(_reason)
  ) RETURNING id INTO _new_submission_id;

  FOR _item IN SELECT value FROM jsonb_array_elements(_normalised_items)
  LOOP
    INSERT INTO public.inspect_audit_submission_amendment_items(
      inspect_organisation_id,audit_id,template_version_id,submission_id,
      criterion_id,evidence_id,item_kind,previous_value,amended_value,reason,created_by
    ) VALUES (
      _audit.inspect_organisation_id,_audit.id,_audit.template_version_id,_new_submission_id,
      nullif(_item->>'criterion_id','')::uuid,
      nullif(_item->>'evidence_id','')::uuid,
      _item->>'item_kind',_item->'previous_value',_item->'amended_value',
      _item->>'reason',_actor
    );
  END LOOP;

  INSERT INTO public.inspect_audit_submission_amendment_events(
    inspect_organisation_id,audit_id,previous_submission_id,new_submission_id,
    actor_id,reason,transaction_id
  ) VALUES (
    _audit.inspect_organisation_id,_audit.id,_previous.id,_new_submission_id,
    _actor,btrim(_reason),txid_current()
  );

  RETURN _new_submission_id;
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_amend_audit_submission(uuid,uuid,text,jsonb)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.inspect_amend_audit_submission(uuid,uuid,text,jsonb)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.inspect_amend_audit_submission(
  _audit_id uuid,
  _expected_previous_submission_id uuid,
  _reason text,
  _items jsonb
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.inspect_amend_audit_submission(
    _audit_id,_expected_previous_submission_id,_reason,_items
  );
$function$;

REVOKE ALL ON FUNCTION public.inspect_amend_audit_submission(uuid,uuid,text,jsonb)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_amend_audit_submission(uuid,uuid,text,jsonb)
  TO authenticated;

COMMENT ON FUNCTION public.inspect_amend_audit_submission(uuid,uuid,text,jsonb) IS
  'Cria uma adenda imutável, linear e transaccional à submissão mais recente, sem alterar a auditoria nem qualquer submissão anterior.';

CREATE OR REPLACE FUNCTION private.inspect_get_audit_submission_chain_metadata(_audit_id uuid)
RETURNS TABLE (
  submission_id uuid,
  audit_id uuid,
  submission_number integer,
  submission_kind text,
  previous_submission_id uuid,
  amendment_reason text,
  snapshot_schema_version integer,
  submitted_at timestamptz,
  submitted_by uuid,
  created_at timestamptz,
  audit_status text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL
    OR NOT private.inspect_is_audit_workspace_manager(_audit_id) THEN
    RAISE EXCEPTION 'Sem permissão para consultar os metadados desta cadeia'
      USING ERRCODE='42501';
  END IF;

  RETURN QUERY
  SELECT s.id,s.audit_id,s.submission_number,s.submission_kind,
         s.previous_submission_id,s.amendment_reason,s.snapshot_schema_version,
         s.submitted_at,s.submitted_by,s.created_at,a.status
  FROM public.inspect_audit_submissions s
  JOIN public.inspect_audits a ON a.id=s.audit_id
  WHERE s.audit_id=_audit_id
  ORDER BY s.submission_number;
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_get_audit_submission_chain_metadata(uuid)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.inspect_get_audit_submission_chain_metadata(uuid)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.inspect_get_audit_submission_chain_metadata(_audit_id uuid)
RETURNS TABLE (
  submission_id uuid,
  audit_id uuid,
  submission_number integer,
  submission_kind text,
  previous_submission_id uuid,
  amendment_reason text,
  snapshot_schema_version integer,
  submitted_at timestamptz,
  submitted_by uuid,
  created_at timestamptz,
  audit_status text
)
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT * FROM private.inspect_get_audit_submission_chain_metadata(_audit_id);
$function$;

REVOKE ALL ON FUNCTION public.inspect_get_audit_submission_chain_metadata(uuid)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_get_audit_submission_chain_metadata(uuid)
  TO authenticated;

COMMENT ON FUNCTION public.inspect_get_audit_submission_chain_metadata(uuid) IS
  'Devolve a cadeia de submissões, predecessor e motivos a owner/admin, sem expor snapshots nem hashes.';

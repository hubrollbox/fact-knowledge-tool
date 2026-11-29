-- FKT Inspect — independent HACCP review, atomic approval and publication.
-- The client can request transitions only through the public invoker RPC wrappers.
-- Status promotion, approval identity, snapshot creation and audit events are server-controlled.

ALTER TABLE public.inspect_food_safety_plan_versions
  ADD COLUMN submitted_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  ADD COLUMN submitted_at timestamptz NULL,
  ADD CONSTRAINT inspect_food_safety_plan_versions_submission_check
    CHECK ((submitted_by IS NULL AND submitted_at IS NULL)
        OR (submitted_by IS NOT NULL AND submitted_at IS NOT NULL));

-- Snapshot and hash are generated only by the publication transaction.
REVOKE UPDATE (snapshot, content_hash)
  ON public.inspect_food_safety_plan_versions FROM authenticated;

CREATE TABLE public.inspect_haccp_version_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  plan_id uuid NOT NULL,
  plan_version_id uuid NOT NULL,
  event_type text NOT NULL CHECK (event_type IN (
    'submitted_for_review', 'approved', 'published', 'superseded'
  )),
  from_status text NULL,
  to_status text NOT NULL,
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  snapshot_hash text NULL,
  note text NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT inspect_haccp_version_events_version_fk
    FOREIGN KEY (plan_version_id, inspect_organisation_id, establishment_id, plan_id)
    REFERENCES public.inspect_food_safety_plan_versions
      (id, inspect_organisation_id, establishment_id, plan_id)
    ON DELETE RESTRICT
);

CREATE INDEX inspect_haccp_version_events_history_idx
  ON public.inspect_haccp_version_events (plan_version_id, created_at DESC);

ALTER TABLE public.inspect_haccp_version_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.inspect_haccp_version_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.inspect_haccp_version_events TO authenticated;

CREATE POLICY inspect_haccp_version_events_select
  ON public.inspect_haccp_version_events
  FOR SELECT TO authenticated
  USING (
    private.inspect_can_read_food_safety_plan(
      inspect_organisation_id, establishment_id
    )
  );

CREATE OR REPLACE FUNCTION private.inspect_guard_haccp_version_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'O histórico HACCP é imutável'
    USING ERRCODE = 'check_violation';
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_guard_haccp_version_event()
  FROM PUBLIC, anon, authenticated;

CREATE TRIGGER inspect_haccp_version_events_immutable
  BEFORE UPDATE OR DELETE ON public.inspect_haccp_version_events
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_haccp_version_event();

-- Only the SECURITY DEFINER workflow functions below may change a version state.
-- The transaction-local flag is combined with the definer execution context.
CREATE OR REPLACE FUNCTION private.inspect_guard_food_safety_plan_version()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
DECLARE
  _transition text := current_setting('fkt.inspect_haccp_transition', true);
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'draft'
      OR NEW.approved_by IS NOT NULL OR NEW.approved_at IS NOT NULL
      OR NEW.submitted_by IS NOT NULL OR NEW.submitted_at IS NOT NULL
      OR NEW.snapshot <> '{}'::jsonb OR NEW.content_hash IS NOT NULL THEN
      RAISE EXCEPTION 'As versões são criadas em rascunho; a revisão exige fluxo próprio'
        USING ERRCODE = 'check_violation';
    END IF;
    NEW.prepared_by := auth.uid();
    RETURN NEW;
  END IF;

  IF NEW.plan_id IS DISTINCT FROM OLD.plan_id
    OR NEW.inspect_organisation_id IS DISTINCT FROM OLD.inspect_organisation_id
    OR NEW.establishment_id IS DISTINCT FROM OLD.establishment_id
    OR NEW.prepared_by IS DISTINCT FROM OLD.prepared_by
    OR NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'A identidade e o âmbito da versão são imutáveis'
      USING ERRCODE = 'check_violation';
  END IF;

  IF OLD.status = 'draft' AND NEW.status = 'draft' THEN
    IF NEW.approved_by IS DISTINCT FROM OLD.approved_by
      OR NEW.approved_at IS DISTINCT FROM OLD.approved_at
      OR NEW.submitted_by IS DISTINCT FROM OLD.submitted_by
      OR NEW.submitted_at IS DISTINCT FROM OLD.submitted_at
      OR NEW.snapshot IS DISTINCT FROM OLD.snapshot
      OR NEW.content_hash IS DISTINCT FROM OLD.content_hash THEN
      RAISE EXCEPTION 'Os dados de revisão e o snapshot são geridos pelo servidor'
        USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;

  IF current_user <> 'postgres' THEN
    RAISE EXCEPTION 'A alteração de estado exige uma operação transaccional autorizada'
      USING ERRCODE = 'check_violation';
  END IF;

  IF OLD.status = 'draft' AND NEW.status = 'in_review'
    AND _transition = 'submit'
    AND NEW.submitted_by = auth.uid()
    AND NEW.submitted_at IS NOT NULL
    AND NEW.approved_by IS NULL AND NEW.approved_at IS NULL
    AND NEW.snapshot = '{}'::jsonb AND NEW.content_hash IS NULL THEN
    RETURN NEW;
  END IF;

  IF OLD.status = 'in_review' AND NEW.status = 'approved'
    AND _transition = 'approve_publish'
    AND NEW.approved_by = auth.uid()
    AND NEW.approved_at IS NOT NULL
    AND NEW.submitted_by IS NOT NULL AND NEW.submitted_at IS NOT NULL
    AND NEW.snapshot <> '{}'::jsonb AND NEW.content_hash IS NOT NULL THEN
    RETURN NEW;
  END IF;

  IF OLD.status = 'approved' AND NEW.status = 'published'
    AND _transition = 'approve_publish'
    AND NEW.approved_by IS NOT DISTINCT FROM OLD.approved_by
    AND NEW.approved_at IS NOT DISTINCT FROM OLD.approved_at
    AND NEW.snapshot IS NOT DISTINCT FROM OLD.snapshot
    AND NEW.content_hash IS NOT DISTINCT FROM OLD.content_hash THEN
    RETURN NEW;
  END IF;

  IF OLD.status = 'published' AND NEW.status = 'superseded'
    AND _transition = 'approve_publish'
    AND NEW.approved_by IS NOT DISTINCT FROM OLD.approved_by
    AND NEW.approved_at IS NOT DISTINCT FROM OLD.approved_at
    AND NEW.snapshot IS NOT DISTINCT FROM OLD.snapshot
    AND NEW.content_hash IS NOT DISTINCT FROM OLD.content_hash THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Transição HACCP inválida ou não autorizada'
    USING ERRCODE = 'check_violation';
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_guard_food_safety_plan_version()
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.inspect_submit_haccp_version(_version_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _version public.inspect_food_safety_plan_versions%ROWTYPE;
  _actor uuid := (SELECT auth.uid());
  _count integer;
BEGIN
  IF _actor IS NULL THEN
    RAISE EXCEPTION 'É necessária autenticação' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO _version
  FROM public.inspect_food_safety_plan_versions
  WHERE id = _version_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Versão HACCP não encontrada' USING ERRCODE = 'P0002';
  END IF;

  IF NOT private.inspect_can_edit_food_safety_plan(
    _version.inspect_organisation_id, _version.establishment_id
  ) THEN
    RAISE EXCEPTION 'Sem competência para submeter este plano' USING ERRCODE = '42501';
  END IF;

  IF _version.status <> 'draft' THEN
    RAISE EXCEPTION 'Só é possível submeter uma versão em rascunho' USING ERRCODE = 'check_violation';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.inspect_food_safety_plans p
    WHERE p.id = _version.plan_id
      AND length(btrim(coalesce(p.scope_description, ''))) > 0
  ) THEN
    RAISE EXCEPTION 'O âmbito e a actividade do plano têm de estar definidos' USING ERRCODE = 'check_violation';
  END IF;

  SELECT count(*) INTO _count FROM public.inspect_processes WHERE plan_version_id = _version_id;
  IF _count = 0 THEN
    RAISE EXCEPTION 'Registe pelo menos um processo' USING ERRCODE = 'check_violation';
  END IF;

  SELECT count(*) INTO _count FROM public.inspect_process_steps WHERE plan_version_id = _version_id;
  IF _count = 0 THEN
    RAISE EXCEPTION 'Registe pelo menos uma etapa' USING ERRCODE = 'check_violation';
  END IF;

  SELECT count(*) INTO _count FROM public.inspect_hazards WHERE plan_version_id = _version_id;
  IF _count = 0 THEN
    RAISE EXCEPTION 'Registe e avalie os perigos do processo' USING ERRCODE = 'check_violation';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.inspect_hazards
    WHERE plan_version_id = _version_id
      AND (
        significance_decision = 'pending'
        OR length(btrim(coalesce(severity_basis, ''))) = 0
        OR length(btrim(coalesce(likelihood_basis, ''))) = 0
        OR length(btrim(coalesce(risk_assessment, ''))) = 0
        OR (significance_decision = 'not_significant'
            AND length(btrim(coalesce(decision_justification, ''))) = 0)
      )
  ) THEN
    RAISE EXCEPTION 'Complete a avaliação e a justificação dos perigos antes da revisão' USING ERRCODE = 'check_violation';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.inspect_hazards h
    WHERE h.plan_version_id = _version_id
      AND NOT EXISTS (
        SELECT 1 FROM public.inspect_control_measures m WHERE m.hazard_id = h.id
      )
  ) THEN
    RAISE EXCEPTION 'Cada perigo identificado tem de estar associado a uma medida de controlo' USING ERRCODE = 'check_violation';
  END IF;

  SELECT count(*) INTO _count FROM public.inspect_control_measures WHERE plan_version_id = _version_id;
  IF _count = 0 THEN
    RAISE EXCEPTION 'Registe pelo menos uma medida de controlo' USING ERRCODE = 'check_violation';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.inspect_control_measures
    WHERE plan_version_id = _version_id
      AND (
        length(btrim(coalesce(responsible_role, ''))) = 0
        OR length(btrim(coalesce(verification_method, ''))) = 0
      )
  ) THEN
    RAISE EXCEPTION 'Defina a função responsável e o método de verificação de cada medida' USING ERRCODE = 'check_violation';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.inspect_control_parameters
    WHERE plan_version_id = _version_id
      AND (
        length(btrim(coalesce(source_reference, ''))) = 0
        OR ((lower_value IS NOT NULL OR upper_value IS NOT NULL)
            AND length(btrim(coalesce(unit_code, ''))) = 0)
        OR (limit_class IN ('legal','guidance')
            AND length(btrim(coalesce(source_version, ''))) = 0)
      )
  ) THEN
    RAISE EXCEPTION 'Complete a fonte, a versão da fonte quando aplicável e as unidades dos parâmetros numéricos' USING ERRCODE = 'check_violation';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.inspect_control_measures m
    WHERE m.plan_version_id = _version_id
      AND m.measure_type = 'ccp'
      AND NOT EXISTS (
        SELECT 1 FROM public.inspect_control_parameters p WHERE p.control_measure_id = m.id
      )
  ) THEN
    RAISE EXCEPTION 'Cada PCC tem de possuir pelo menos um parâmetro de controlo' USING ERRCODE = 'check_violation';
  END IF;

  PERFORM pg_catalog.set_config('fkt.inspect_haccp_transition', 'submit', true);

  UPDATE public.inspect_food_safety_plan_versions
  SET status = 'in_review',
      submitted_by = _actor,
      submitted_at = pg_catalog.clock_timestamp()
  WHERE id = _version_id;

  INSERT INTO public.inspect_haccp_version_events (
    inspect_organisation_id, establishment_id, plan_id, plan_version_id,
    event_type, from_status, to_status, actor_id, note
  ) VALUES (
    _version.inspect_organisation_id, _version.establishment_id, _version.plan_id, _version.id,
    'submitted_for_review', 'draft', 'in_review', _actor, 'Versão submetida para revisão'
  );

  RETURN _version_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.inspect_approve_publish_haccp_version(_version_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _version public.inspect_food_safety_plan_versions%ROWTYPE;
  _plan public.inspect_food_safety_plans%ROWTYPE;
  _actor uuid := (SELECT auth.uid());
  _snapshot jsonb;
  _hash text;
  _previous record;
BEGIN
  IF _actor IS NULL THEN
    RAISE EXCEPTION 'É necessária autenticação' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO _version
  FROM public.inspect_food_safety_plan_versions
  WHERE id = _version_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Versão HACCP não encontrada' USING ERRCODE = 'P0002';
  END IF;

  IF NOT private.inspect_has_active_establishment_role(
    _version.inspect_organisation_id, _version.establishment_id,
    ARRAY['manager','haccp_responsible']::text[]
  ) THEN
    RAISE EXCEPTION 'Sem competência para rever e aprovar este plano' USING ERRCODE = '42501';
  END IF;

  IF _version.status <> 'in_review' THEN
    RAISE EXCEPTION 'Só pode ser aprovada uma versão submetida para revisão' USING ERRCODE = 'check_violation';
  END IF;

  IF _version.prepared_by = _actor OR _version.submitted_by = _actor THEN
    RAISE EXCEPTION 'O preparador e quem submete a versão não podem aprovar/publicar essa mesma versão' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO _plan
  FROM public.inspect_food_safety_plans
  WHERE id = _version.plan_id
  FOR UPDATE;

  IF _version.valid_from IS NULL THEN
    RAISE EXCEPTION 'Defina a data de início de vigência antes de publicar' USING ERRCODE = 'check_violation';
  END IF;

  IF _version.valid_until IS NOT NULL AND _version.valid_until <= _version.valid_from THEN
    RAISE EXCEPTION 'O fim da vigência tem de ser posterior ao início' USING ERRCODE = 'check_violation';
  END IF;

  _snapshot := pg_catalog.jsonb_build_object(
    'schema_version', 1,
    'captured_at', pg_catalog.clock_timestamp(),
    'plan', pg_catalog.jsonb_build_object(
      'id', _plan.id, 'code', _plan.plan_code, 'title', _plan.title,
      'scope_description', _plan.scope_description
    ),
    'version', pg_catalog.jsonb_build_object(
      'id', _version.id, 'number', _version.version_number,
      'valid_from', _version.valid_from, 'valid_until', _version.valid_until,
      'prepared_by', _version.prepared_by, 'submitted_by', _version.submitted_by,
      'submitted_at', _version.submitted_at
    ),
    'processes', coalesce((
      SELECT pg_catalog.jsonb_agg(pg_catalog.to_jsonb(x) ORDER BY x.sequence_no, x.code)
      FROM public.inspect_processes x WHERE x.plan_version_id = _version_id
    ), '[]'::jsonb),
    'steps', coalesce((
      SELECT pg_catalog.jsonb_agg(pg_catalog.to_jsonb(x) ORDER BY x.sequence_no, x.step_code)
      FROM public.inspect_process_steps x WHERE x.plan_version_id = _version_id
    ), '[]'::jsonb),
    'hazards', coalesce((
      SELECT pg_catalog.jsonb_agg(pg_catalog.to_jsonb(x) ORDER BY x.created_at, x.id)
      FROM public.inspect_hazards x WHERE x.plan_version_id = _version_id
    ), '[]'::jsonb),
    'control_measures', coalesce((
      SELECT pg_catalog.jsonb_agg(pg_catalog.to_jsonb(x) ORDER BY x.created_at, x.id)
      FROM public.inspect_control_measures x WHERE x.plan_version_id = _version_id
    ), '[]'::jsonb),
    'control_parameters', coalesce((
      SELECT pg_catalog.jsonb_agg(pg_catalog.to_jsonb(x) ORDER BY x.parameter_code)
      FROM public.inspect_control_parameters x WHERE x.plan_version_id = _version_id
    ), '[]'::jsonb)
  );

  _hash := pg_catalog.encode(extensions.digest(
    pg_catalog.convert_to(_snapshot::text, 'UTF8'), 'sha256'
  ), 'hex');

  PERFORM pg_catalog.set_config('fkt.inspect_haccp_transition', 'approve_publish', true);

  FOR _previous IN
    SELECT id, inspect_organisation_id, establishment_id, plan_id, status, content_hash
    FROM public.inspect_food_safety_plan_versions
    WHERE plan_id = _version.plan_id AND status = 'published' AND id <> _version_id
    FOR UPDATE
  LOOP
    UPDATE public.inspect_food_safety_plan_versions
    SET status = 'superseded'
    WHERE id = _previous.id;

    INSERT INTO public.inspect_haccp_version_events (
      inspect_organisation_id, establishment_id, plan_id, plan_version_id,
      event_type, from_status, to_status, actor_id, snapshot_hash, note
    ) VALUES (
      _previous.inspect_organisation_id, _previous.establishment_id, _previous.plan_id, _previous.id,
      'superseded', 'published', 'superseded', _actor, _previous.content_hash,
      'Substituída por nova versão publicada'
    );
  END LOOP;

  UPDATE public.inspect_food_safety_plan_versions
  SET status = 'approved',
      approved_by = _actor,
      approved_at = pg_catalog.clock_timestamp(),
      snapshot = _snapshot,
      content_hash = _hash
  WHERE id = _version_id;

  INSERT INTO public.inspect_haccp_version_events (
    inspect_organisation_id, establishment_id, plan_id, plan_version_id,
    event_type, from_status, to_status, actor_id, snapshot_hash, note
  ) VALUES (
    _version.inspect_organisation_id, _version.establishment_id, _version.plan_id, _version.id,
    'approved', 'in_review', 'approved', _actor, _hash, 'Versão aprovada por revisor distinto do autor'
  );

  UPDATE public.inspect_food_safety_plan_versions
  SET status = 'published'
  WHERE id = _version_id;

  INSERT INTO public.inspect_haccp_version_events (
    inspect_organisation_id, establishment_id, plan_id, plan_version_id,
    event_type, from_status, to_status, actor_id, snapshot_hash, note
  ) VALUES (
    _version.inspect_organisation_id, _version.establishment_id, _version.plan_id, _version.id,
    'published', 'approved', 'published', _actor, _hash, 'Publicação transaccional concluída'
  );

  UPDATE public.inspect_food_safety_plans
  SET status = 'active'
  WHERE id = _version.plan_id;

  RETURN _version_id;
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_submit_haccp_version(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.inspect_approve_publish_haccp_version(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.inspect_submit_haccp_version(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_approve_publish_haccp_version(uuid) TO authenticated;

-- Public invoker wrappers are the only RPC entry points exposed to PostgREST.
CREATE OR REPLACE FUNCTION public.inspect_submit_haccp_version(_version_id uuid)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.inspect_submit_haccp_version(_version_id);
$function$;

CREATE OR REPLACE FUNCTION public.inspect_approve_publish_haccp_version(_version_id uuid)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.inspect_approve_publish_haccp_version(_version_id);
$function$;

REVOKE ALL ON FUNCTION public.inspect_submit_haccp_version(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.inspect_approve_publish_haccp_version(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.inspect_submit_haccp_version(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.inspect_approve_publish_haccp_version(uuid) TO authenticated;


-- Atomic plan + first-version creation. Prevents orphan plans when the
-- initial version insert fails.
CREATE OR REPLACE FUNCTION private.inspect_create_haccp_plan(
  _organisation_id uuid,
  _establishment_id uuid,
  _plan_code text,
  _title text,
  _scope_description text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _plan_id uuid;
  _version_id uuid;
BEGIN
  IF _actor IS NULL OR NOT private.inspect_can_edit_food_safety_plan(
    _organisation_id, _establishment_id
  ) THEN
    RAISE EXCEPTION 'Sem competência para criar um plano HACCP' USING ERRCODE = '42501';
  END IF;

  IF length(btrim(coalesce(_plan_code, ''))) NOT BETWEEN 1 AND 40
    OR length(btrim(coalesce(_title, ''))) NOT BETWEEN 2 AND 180 THEN
    RAISE EXCEPTION 'Código ou designação do plano inválidos' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.inspect_food_safety_plans (
    inspect_organisation_id, establishment_id, plan_code, title, scope_description
  ) VALUES (
    _organisation_id, _establishment_id, btrim(_plan_code), btrim(_title),
    nullif(btrim(coalesce(_scope_description, '')), '')
  ) RETURNING id INTO _plan_id;

  INSERT INTO public.inspect_food_safety_plan_versions (
    inspect_organisation_id, establishment_id, plan_id, version_number, version_note
  ) VALUES (
    _organisation_id, _establishment_id, _plan_id, 1, 'Versão inicial em rascunho'
  ) RETURNING id INTO _version_id;

  RETURN pg_catalog.jsonb_build_object('plan_id', _plan_id, 'version_id', _version_id);
END;
$function$;

-- New versions are created under a plan row lock. If a published version
-- exists, its normalized content is copied to the new editable draft.
-- Only one open draft/review cycle is allowed per plan.
CREATE OR REPLACE FUNCTION private.inspect_create_haccp_version(
  _plan_id uuid,
  _version_note text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _plan public.inspect_food_safety_plans%ROWTYPE;
  _source_version_id uuid;
  _new_version_id uuid;
  _next_number integer;
  _process record;
  _step record;
  _hazard record;
  _measure record;
  _new_id uuid;
  _process_map jsonb := '{}'::jsonb;
  _step_map jsonb := '{}'::jsonb;
  _hazard_map jsonb := '{}'::jsonb;
  _measure_map jsonb := '{}'::jsonb;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'É necessária autenticação' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO _plan
  FROM public.inspect_food_safety_plans
  WHERE id = _plan_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Plano HACCP não encontrado' USING ERRCODE = 'P0002';
  END IF;

  IF NOT private.inspect_can_edit_food_safety_plan(
    _plan.inspect_organisation_id, _plan.establishment_id
  ) THEN
    RAISE EXCEPTION 'Sem competência para criar uma versão' USING ERRCODE = '42501';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.inspect_food_safety_plan_versions
    WHERE plan_id = _plan_id AND status IN ('draft','in_review','approved')
  ) THEN
    RAISE EXCEPTION 'Conclua ou retire o ciclo de revisão existente antes de criar outra versão'
      USING ERRCODE = 'check_violation';
  END IF;

  SELECT id INTO _source_version_id
  FROM public.inspect_food_safety_plan_versions
  WHERE plan_id = _plan_id AND status = 'published'
  ORDER BY version_number DESC
  LIMIT 1;

  IF _source_version_id IS NULL THEN
    SELECT id INTO _source_version_id
    FROM public.inspect_food_safety_plan_versions
    WHERE plan_id = _plan_id
    ORDER BY version_number DESC
    LIMIT 1;
  END IF;

  SELECT coalesce(max(version_number), 0) + 1 INTO _next_number
  FROM public.inspect_food_safety_plan_versions
  WHERE plan_id = _plan_id;

  INSERT INTO public.inspect_food_safety_plan_versions (
    inspect_organisation_id, establishment_id, plan_id, version_number, version_note
  ) VALUES (
    _plan.inspect_organisation_id, _plan.establishment_id, _plan.id,
    _next_number, nullif(btrim(coalesce(_version_note, '')), '')
  ) RETURNING id INTO _new_version_id;

  IF _source_version_id IS NOT NULL THEN
    FOR _process IN
      SELECT * FROM public.inspect_processes
      WHERE plan_version_id = _source_version_id
      ORDER BY sequence_no, code
    LOOP
      INSERT INTO public.inspect_processes (
        inspect_organisation_id, establishment_id, plan_id, plan_version_id,
        code, name, description, sequence_no, status
      ) VALUES (
        _process.inspect_organisation_id, _process.establishment_id, _process.plan_id,
        _new_version_id, _process.code, _process.name, _process.description,
        _process.sequence_no, _process.status
      ) RETURNING id INTO _new_id;
      _process_map := pg_catalog.jsonb_set(
        _process_map, ARRAY[_process.id::text], pg_catalog.to_jsonb(_new_id::text), true
      );
    END LOOP;

    FOR _step IN
      SELECT * FROM public.inspect_process_steps
      WHERE plan_version_id = _source_version_id
      ORDER BY sequence_no, step_code
    LOOP
      INSERT INTO public.inspect_process_steps (
        inspect_organisation_id, establishment_id, plan_id, plan_version_id,
        process_id, step_code, name, description, sequence_no
      ) VALUES (
        _step.inspect_organisation_id, _step.establishment_id, _step.plan_id,
        _new_version_id, (_process_map ->> _step.process_id::text)::uuid,
        _step.step_code, _step.name, _step.description, _step.sequence_no
      ) RETURNING id INTO _new_id;
      _step_map := pg_catalog.jsonb_set(
        _step_map, ARRAY[_step.id::text], pg_catalog.to_jsonb(_new_id::text), true
      );
    END LOOP;

    FOR _hazard IN
      SELECT * FROM public.inspect_hazards
      WHERE plan_version_id = _source_version_id
      ORDER BY created_at, id
    LOOP
      INSERT INTO public.inspect_hazards (
        inspect_organisation_id, establishment_id, plan_id, plan_version_id,
        process_step_id, hazard_category, description, cause, severity_basis,
        likelihood_basis, risk_assessment, significance_decision, decision_justification
      ) VALUES (
        _hazard.inspect_organisation_id, _hazard.establishment_id, _hazard.plan_id,
        _new_version_id, (_step_map ->> _hazard.process_step_id::text)::uuid,
        _hazard.hazard_category, _hazard.description, _hazard.cause,
        _hazard.severity_basis, _hazard.likelihood_basis, _hazard.risk_assessment,
        _hazard.significance_decision, _hazard.decision_justification
      ) RETURNING id INTO _new_id;
      _hazard_map := pg_catalog.jsonb_set(
        _hazard_map, ARRAY[_hazard.id::text], pg_catalog.to_jsonb(_new_id::text), true
      );
    END LOOP;

    FOR _measure IN
      SELECT * FROM public.inspect_control_measures
      WHERE plan_version_id = _source_version_id
      ORDER BY created_at, id
    LOOP
      INSERT INTO public.inspect_control_measures (
        inspect_organisation_id, establishment_id, plan_id, plan_version_id,
        hazard_id, measure_type, description, responsible_role,
        verification_method, corrective_reference
      ) VALUES (
        _measure.inspect_organisation_id, _measure.establishment_id, _measure.plan_id,
        _new_version_id, (_hazard_map ->> _measure.hazard_id::text)::uuid,
        _measure.measure_type, _measure.description, _measure.responsible_role,
        _measure.verification_method, _measure.corrective_reference
      ) RETURNING id INTO _new_id;
      _measure_map := pg_catalog.jsonb_set(
        _measure_map, ARRAY[_measure.id::text], pg_catalog.to_jsonb(_new_id::text), true
      );
    END LOOP;

    INSERT INTO public.inspect_control_parameters (
      inspect_organisation_id, establishment_id, plan_id, plan_version_id,
      control_measure_id, parameter_code, parameter_name, comparison_operator,
      lower_value, upper_value, text_value, unit_code, limit_class,
      source_reference, source_version, applicability, effective_from, effective_until
    )
    SELECT
      p.inspect_organisation_id, p.establishment_id, p.plan_id, _new_version_id,
      (_measure_map ->> p.control_measure_id::text)::uuid,
      p.parameter_code, p.parameter_name, p.comparison_operator,
      p.lower_value, p.upper_value, p.text_value, p.unit_code, p.limit_class,
      p.source_reference, p.source_version, p.applicability, p.effective_from, p.effective_until
    FROM public.inspect_control_parameters p
    WHERE p.plan_version_id = _source_version_id;
  END IF;

  RETURN _new_version_id;
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_create_haccp_plan(uuid, uuid, text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.inspect_create_haccp_version(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.inspect_create_haccp_plan(uuid, uuid, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_create_haccp_version(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.inspect_create_haccp_plan(
  _organisation_id uuid, _establishment_id uuid, _plan_code text, _title text,
  _scope_description text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.inspect_create_haccp_plan(
    _organisation_id, _establishment_id, _plan_code, _title, _scope_description
  );
$function$;

CREATE OR REPLACE FUNCTION public.inspect_create_haccp_version(
  _plan_id uuid, _version_note text DEFAULT NULL
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.inspect_create_haccp_version(_plan_id, _version_note);
$function$;

REVOKE ALL ON FUNCTION public.inspect_create_haccp_plan(uuid, uuid, text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.inspect_create_haccp_version(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.inspect_create_haccp_plan(uuid, uuid, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.inspect_create_haccp_version(uuid, text) TO authenticated;

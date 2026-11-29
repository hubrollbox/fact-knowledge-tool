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

  IF _version.prepared_by = _actor THEN
    RAISE EXCEPTION 'O autor do rascunho não pode aprovar a sua própria versão' USING ERRCODE = '42501';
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

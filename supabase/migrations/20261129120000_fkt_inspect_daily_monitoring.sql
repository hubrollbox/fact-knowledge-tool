-- FKT Inspect — first operational slice: scheduled monitoring and immutable readings.
-- Migration repository/CI only. Production application requires separate explicit approval.

ALTER TABLE public.inspect_equipment
  ADD CONSTRAINT inspect_equipment_id_establishment_unique
  UNIQUE (id, inspect_organisation_id, establishment_id);

ALTER TABLE public.inspect_control_parameters
  ADD CONSTRAINT inspect_control_parameters_id_measure_scope_unique
  UNIQUE (id, inspect_organisation_id, establishment_id, plan_id, plan_version_id, control_measure_id),
  ADD CONSTRAINT inspect_control_parameters_id_establishment_unique
  UNIQUE (id, inspect_organisation_id, establishment_id);

CREATE TABLE public.inspect_monitoring_controls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  plan_id uuid NOT NULL,
  plan_version_id uuid NOT NULL,
  control_measure_id uuid NOT NULL,
  control_parameter_id uuid NOT NULL,
  area_id uuid NULL,
  equipment_id uuid NULL,
  control_code text NOT NULL CHECK (length(btrim(control_code)) BETWEEN 1 AND 40),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 2 AND 160),
  method text NOT NULL CHECK (length(btrim(method)) BETWEEN 2 AND 1000),
  frequency_value integer NULL,
  frequency_unit text NOT NULL CHECK (frequency_unit IN ('minute','hour','day','week')),
  first_due_at timestamptz NULL,
  due_window_minutes integer NULL CHECK (due_window_minutes IS NULL OR due_window_minutes > 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  CONSTRAINT inspect_monitoring_controls_plan_measure_fk
    FOREIGN KEY (control_measure_id,inspect_organisation_id,establishment_id,plan_id,plan_version_id)
    REFERENCES public.inspect_control_measures(id,inspect_organisation_id,establishment_id,plan_id,plan_version_id) ON DELETE RESTRICT,
  CONSTRAINT inspect_monitoring_controls_parameter_fk
    FOREIGN KEY (control_parameter_id,inspect_organisation_id,establishment_id,plan_id,plan_version_id,control_measure_id)
    REFERENCES public.inspect_control_parameters(id,inspect_organisation_id,establishment_id,plan_id,plan_version_id,control_measure_id) ON DELETE RESTRICT,
  CONSTRAINT inspect_monitoring_controls_area_fk
    FOREIGN KEY (area_id,inspect_organisation_id,establishment_id)
    REFERENCES public.inspect_areas(id,inspect_organisation_id,establishment_id) ON DELETE RESTRICT,
  CONSTRAINT inspect_monitoring_controls_equipment_fk
    FOREIGN KEY (equipment_id,inspect_organisation_id,establishment_id)
    REFERENCES public.inspect_equipment(id,inspect_organisation_id,establishment_id) ON DELETE RESTRICT,
  CONSTRAINT inspect_monitoring_controls_location_check CHECK ((area_id IS NULL) <> (equipment_id IS NULL)),
  CONSTRAINT inspect_monitoring_controls_frequency_check CHECK (
    frequency_value>0 AND first_due_at IS NOT NULL
  ),
  CONSTRAINT inspect_monitoring_controls_id_scope_unique UNIQUE (id,inspect_organisation_id,establishment_id,plan_id,plan_version_id),
  CONSTRAINT inspect_monitoring_controls_id_establishment_unique UNIQUE (id,inspect_organisation_id,establishment_id)
);
CREATE UNIQUE INDEX inspect_monitoring_controls_code_unique
  ON public.inspect_monitoring_controls(establishment_id,lower(btrim(control_code)));
CREATE INDEX inspect_monitoring_controls_active_idx
  ON public.inspect_monitoring_controls(inspect_organisation_id,establishment_id,is_active);

CREATE TABLE public.inspect_monitoring_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  monitoring_control_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  valid_from timestamptz NOT NULL DEFAULT clock_timestamp(),
  valid_until timestamptz NULL,
  assigned_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT inspect_monitoring_assignments_control_fk
    FOREIGN KEY (monitoring_control_id,inspect_organisation_id,establishment_id)
    REFERENCES public.inspect_monitoring_controls(id,inspect_organisation_id,establishment_id) ON DELETE RESTRICT,
  CONSTRAINT inspect_monitoring_assignments_period_check CHECK (valid_until IS NULL OR valid_until>valid_from),
  CONSTRAINT inspect_monitoring_assignments_id_scope_unique UNIQUE(id,inspect_organisation_id,establishment_id)
);
CREATE UNIQUE INDEX inspect_monitoring_assignments_active_unique
  ON public.inspect_monitoring_assignments(monitoring_control_id,user_id) WHERE valid_until IS NULL;

CREATE TABLE public.inspect_monitoring_schedule_cursors (
  monitoring_control_id uuid PRIMARY KEY,
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  generated_through timestamptz NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT inspect_monitoring_schedule_cursors_control_fk
    FOREIGN KEY(monitoring_control_id,inspect_organisation_id,establishment_id)
    REFERENCES public.inspect_monitoring_controls(id,inspect_organisation_id,establishment_id) ON DELETE RESTRICT
);

CREATE TABLE public.inspect_monitoring_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  monitoring_control_id uuid NOT NULL,
  scheduled_for timestamptz NOT NULL,
  due_until timestamptz NULL,
  status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','completed','missed','waived','cancelled')),
  waiver_reason text NULL,
  instruction_snapshot jsonb NOT NULL,
  generated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  completed_at timestamptz NULL,
  CONSTRAINT inspect_monitoring_tasks_control_fk
    FOREIGN KEY(monitoring_control_id,inspect_organisation_id,establishment_id)
    REFERENCES public.inspect_monitoring_controls(id,inspect_organisation_id,establishment_id) ON DELETE RESTRICT,
  CONSTRAINT inspect_monitoring_tasks_due_check CHECK(due_until IS NULL OR due_until>=scheduled_for),
  CONSTRAINT inspect_monitoring_tasks_waiver_check CHECK(status<>'waived' OR length(btrim(coalesce(waiver_reason,'')))>=3),
  CONSTRAINT inspect_monitoring_tasks_id_scope_unique UNIQUE(id,inspect_organisation_id,establishment_id),
  CONSTRAINT inspect_monitoring_tasks_id_control_unique UNIQUE(id,inspect_organisation_id,establishment_id,monitoring_control_id)
);
CREATE UNIQUE INDEX inspect_monitoring_tasks_control_schedule_unique
  ON public.inspect_monitoring_tasks(monitoring_control_id,scheduled_for);
CREATE INDEX inspect_monitoring_tasks_queue_idx
  ON public.inspect_monitoring_tasks(inspect_organisation_id,establishment_id,status,scheduled_for);

CREATE TABLE public.inspect_monitoring_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  task_id uuid NOT NULL,
  monitoring_control_id uuid NOT NULL,
  plan_id uuid NOT NULL,
  plan_version_id uuid NOT NULL,
  control_measure_id uuid NOT NULL,
  control_parameter_id uuid NOT NULL,
  observed_value numeric(12,4) NULL,
  observed_text text NULL,
  unit_code text NULL,
  observed_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  recorded_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  is_retroactive boolean NOT NULL DEFAULT false,
  retroactive_reason text NULL,
  result_status text NOT NULL CHECK(result_status IN ('within_limit','deviation','not_applicable','not_verifiable')),
  comment text NULL,
  parameter_snapshot jsonb NOT NULL,
  submitted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT inspect_monitoring_records_task_fk
    FOREIGN KEY(task_id,inspect_organisation_id,establishment_id,monitoring_control_id)
    REFERENCES public.inspect_monitoring_tasks(id,inspect_organisation_id,establishment_id,monitoring_control_id) ON DELETE RESTRICT,
  CONSTRAINT inspect_monitoring_records_control_fk
    FOREIGN KEY(monitoring_control_id,inspect_organisation_id,establishment_id,plan_id,plan_version_id)
    REFERENCES public.inspect_monitoring_controls(id,inspect_organisation_id,establishment_id,plan_id,plan_version_id) ON DELETE RESTRICT,
  CONSTRAINT inspect_monitoring_records_parameter_fk
    FOREIGN KEY(control_parameter_id,inspect_organisation_id,establishment_id,plan_id,plan_version_id,control_measure_id)
    REFERENCES public.inspect_control_parameters(id,inspect_organisation_id,establishment_id,plan_id,plan_version_id,control_measure_id) ON DELETE RESTRICT,
  CONSTRAINT inspect_monitoring_records_retroactive_check
    CHECK(NOT is_retroactive OR length(btrim(coalesce(retroactive_reason,'')))>=3),
  CONSTRAINT inspect_monitoring_records_value_check
    CHECK(result_status NOT IN ('within_limit','deviation') OR observed_value IS NOT NULL OR length(btrim(coalesce(observed_text,'')))>0),
  CONSTRAINT inspect_monitoring_records_id_scope_unique UNIQUE(id,inspect_organisation_id,establishment_id),
  CONSTRAINT inspect_monitoring_records_task_unique UNIQUE(task_id)
);
CREATE INDEX inspect_monitoring_records_establishment_date_idx
  ON public.inspect_monitoring_records(inspect_organisation_id,establishment_id,observed_at DESC);

CREATE TABLE public.inspect_monitoring_record_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  monitoring_record_id uuid NOT NULL,
  event_type text NOT NULL CHECK(event_type IN ('submitted','correction_requested','corrected','reviewed','rejected','voided')),
  previous_value jsonb NULL,
  new_value jsonb NULL,
  reason text NOT NULL CHECK(length(btrim(reason))>=3),
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT inspect_monitoring_record_events_record_fk
    FOREIGN KEY(monitoring_record_id,inspect_organisation_id,establishment_id)
    REFERENCES public.inspect_monitoring_records(id,inspect_organisation_id,establishment_id) ON DELETE RESTRICT
);

CREATE OR REPLACE FUNCTION private.inspect_guard_monitoring_control()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public
AS $function$
DECLARE v_status text;
BEGIN
  SELECT status INTO v_status FROM public.inspect_food_safety_plan_versions
   WHERE id=NEW.plan_version_id AND plan_id=NEW.plan_id
     AND inspect_organisation_id=NEW.inspect_organisation_id
     AND establishment_id=NEW.establishment_id;
  IF TG_OP='INSERT' AND v_status IS DISTINCT FROM 'published' THEN
    RAISE EXCEPTION 'Os controlos operacionais exigem uma versão HACCP publicada' USING ERRCODE='check_violation';
  END IF;
  IF TG_OP='UPDATE' AND (
    NEW.inspect_organisation_id IS DISTINCT FROM OLD.inspect_organisation_id OR
    NEW.establishment_id IS DISTINCT FROM OLD.establishment_id OR
    NEW.plan_id IS DISTINCT FROM OLD.plan_id OR
    NEW.plan_version_id IS DISTINCT FROM OLD.plan_version_id OR
    NEW.control_measure_id IS DISTINCT FROM OLD.control_measure_id OR
    NEW.control_parameter_id IS DISTINCT FROM OLD.control_parameter_id
  ) THEN
    RAISE EXCEPTION 'A origem HACCP de um controlo é imutável' USING ERRCODE='check_violation';
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_guard_monitoring_control() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER inspect_monitoring_controls_plan_guard
  BEFORE INSERT OR UPDATE ON public.inspect_monitoring_controls
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_monitoring_control();

CREATE OR REPLACE FUNCTION private.inspect_guard_monitoring_record()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog
AS $function$
BEGIN
  IF TG_OP='UPDATE' OR TG_OP='DELETE' THEN
    RAISE EXCEPTION 'Registos submetidos são imutáveis; use um evento de correcção' USING ERRCODE='check_violation';
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_guard_monitoring_record() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER inspect_monitoring_records_immutable
  BEFORE UPDATE OR DELETE ON public.inspect_monitoring_records
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_monitoring_record();

CREATE OR REPLACE FUNCTION public.inspect_generate_monitoring_tasks(
  _establishment_id uuid, _from timestamptz, _through timestamptz
) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE
  v_org uuid; v_actor uuid := auth.uid(); c record; v_step interval;
  v_cursor timestamptz; v_start timestamptz; v_seconds numeric; v_count integer:=0;
  v_scheduled timestamptz;
BEGIN
  IF v_actor IS NULL OR _from IS NULL OR _through IS NULL OR _through<=_from
     OR _through-_from>interval '14 days'
     OR _from<clock_timestamp()-interval '14 days'
     OR _through>clock_timestamp()+interval '14 days' THEN
    RAISE EXCEPTION 'Janela de geração inválida (máximo de 14 dias)' USING ERRCODE='22023';
  END IF;
  SELECT e.inspect_organisation_id INTO v_org
  FROM public.inspect_establishments e WHERE e.id=_establishment_id AND e.status='active';
  IF v_org IS NULL OR NOT private.inspect_has_active_establishment_role(
    v_org,_establishment_id,ARRAY['manager','haccp_responsible','staff']::text[]) THEN
    RAISE EXCEPTION 'Sem acesso ao estabelecimento' USING ERRCODE='42501';
  END IF;
  FOR c IN
    SELECT mc.*, cp.parameter_name,cp.comparison_operator,cp.lower_value,cp.upper_value,
           cp.text_value,cp.unit_code,cp.limit_class,cp.source_reference,cp.source_version
    FROM public.inspect_monitoring_controls mc
    JOIN public.inspect_food_safety_plan_versions v
      ON v.id=mc.plan_version_id AND v.plan_id=mc.plan_id
     AND v.inspect_organisation_id=mc.inspect_organisation_id
     AND v.establishment_id=mc.establishment_id AND v.status='published'
    JOIN public.inspect_control_parameters cp
      ON cp.id=mc.control_parameter_id AND cp.inspect_organisation_id=mc.inspect_organisation_id
     AND cp.establishment_id=mc.establishment_id AND cp.plan_id=mc.plan_id
     AND cp.plan_version_id=mc.plan_version_id AND cp.control_measure_id=mc.control_measure_id
    WHERE mc.establishment_id=_establishment_id AND mc.is_active
  LOOP
    v_step:=CASE c.frequency_unit
      WHEN 'minute' THEN make_interval(mins=>c.frequency_value)
      WHEN 'hour' THEN make_interval(hours=>c.frequency_value)
      WHEN 'day' THEN make_interval(days=>c.frequency_value)
      WHEN 'week' THEN make_interval(days=>c.frequency_value*7)
    END;
    INSERT INTO public.inspect_monitoring_schedule_cursors(monitoring_control_id,inspect_organisation_id,establishment_id,generated_through)
    VALUES(c.id,v_org,_establishment_id,c.first_due_at-v_step)
    ON CONFLICT(monitoring_control_id) DO NOTHING;
    SELECT generated_through INTO v_cursor
    FROM public.inspect_monitoring_schedule_cursors WHERE monitoring_control_id=c.id FOR UPDATE;
    v_seconds:=extract(epoch FROM v_step);
    IF v_seconds<=0 THEN RAISE EXCEPTION 'Frequência inválida' USING ERRCODE='check_violation'; END IF;
    -- Keep every occurrence anchored to first_due_at, even when a previous
    -- generation window ended between two scheduled instants.
    v_start:=c.first_due_at + (
      ceil(extract(epoch FROM (GREATEST(c.first_due_at,_from,v_cursor+interval '1 microsecond')-c.first_due_at))/v_seconds)::bigint * v_step
    );
    FOR v_scheduled IN SELECT generate_series(v_start,_through,v_step)
    LOOP
      INSERT INTO public.inspect_monitoring_tasks(
        inspect_organisation_id,establishment_id,monitoring_control_id,scheduled_for,due_until,instruction_snapshot
      ) VALUES (
        v_org,_establishment_id,c.id,v_scheduled,
        CASE WHEN c.due_window_minutes IS NULL THEN NULL ELSE v_scheduled+make_interval(mins=>c.due_window_minutes) END,
        jsonb_build_object('control_code',c.control_code,'title',c.title,'method',c.method,
          'parameter_name',c.parameter_name,'comparison_operator',c.comparison_operator,
          'lower_value',c.lower_value,'upper_value',c.upper_value,'text_value',c.text_value,
          'unit_code',c.unit_code,'limit_class',c.limit_class,'source_reference',c.source_reference,
          'source_version',c.source_version,'plan_version_id',c.plan_version_id,
          'area_id',c.area_id,'equipment_id',c.equipment_id)
      ) ON CONFLICT(monitoring_control_id,scheduled_for) DO NOTHING;
      IF FOUND THEN
        v_count:=v_count+1;
        IF v_count>5000 THEN RAISE EXCEPTION 'A janela gera mais de 5000 tarefas; reduza o período ou reveja a frequência configurada' USING ERRCODE='22023'; END IF;
      END IF;
    END LOOP;
    UPDATE public.inspect_monitoring_schedule_cursors SET generated_through=GREATEST(generated_through,_through),updated_at=clock_timestamp()
      WHERE monitoring_control_id=c.id;
  END LOOP;
  UPDATE public.inspect_monitoring_tasks SET status='missed'
   WHERE establishment_id=_establishment_id AND status='pending'
     AND due_until IS NOT NULL AND due_until<clock_timestamp();
  RETURN v_count;
END;
$function$;

CREATE OR REPLACE FUNCTION public.inspect_submit_monitoring_record(
  _task_id uuid, _observed_value numeric DEFAULT NULL, _observed_text text DEFAULT NULL,
  _result_override text DEFAULT NULL, _comment text DEFAULT NULL,
  _observed_at timestamptz DEFAULT clock_timestamp(),
  _is_retroactive boolean DEFAULT false, _retroactive_reason text DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE t record; p record; v_actor uuid:=auth.uid(); v_status text;
  v_snapshot jsonb; v_id uuid;
BEGIN
  IF v_actor IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501'; END IF;
  SELECT task.*,mc.control_parameter_id,mc.id AS control_id,mc.plan_id,mc.plan_version_id,mc.control_measure_id
    INTO t
  FROM public.inspect_monitoring_tasks task
  JOIN public.inspect_monitoring_controls mc ON mc.id=task.monitoring_control_id
    AND mc.inspect_organisation_id=task.inspect_organisation_id AND mc.establishment_id=task.establishment_id
  WHERE task.id=_task_id AND task.status='pending' FOR UPDATE OF task;
  IF NOT FOUND THEN RAISE EXCEPTION 'Tarefa inexistente ou já encerrada' USING ERRCODE='P0002'; END IF;
  IF NOT private.inspect_has_active_establishment_role(t.inspect_organisation_id,t.establishment_id,ARRAY['manager','haccp_responsible']::text[])
    AND NOT EXISTS (
      SELECT 1 FROM public.inspect_monitoring_assignments a
      WHERE a.monitoring_control_id=t.control_id AND a.user_id=v_actor
        AND a.valid_from<=clock_timestamp() AND (a.valid_until IS NULL OR a.valid_until>clock_timestamp())
        AND private.inspect_has_active_establishment_role(t.inspect_organisation_id,t.establishment_id,ARRAY['staff','manager','haccp_responsible']::text[])
    ) THEN
    RAISE EXCEPTION 'A tarefa não está atribuída a este utilizador' USING ERRCODE='42501';
  END IF;
  IF _observed_at IS NULL OR (_is_retroactive AND length(btrim(coalesce(_retroactive_reason,'')))<3)
     OR (NOT _is_retroactive AND _observed_at<clock_timestamp()-interval '5 minutes')
     OR _observed_at>clock_timestamp()+interval '5 minutes' THEN
    RAISE EXCEPTION 'Registo retroactivo exige justificação' USING ERRCODE='22023';
  END IF;
  IF _result_override IS NOT NULL AND _result_override NOT IN ('not_applicable','not_verifiable') THEN
    RAISE EXCEPTION 'Estado de resultado inválido' USING ERRCODE='22023';
  END IF;
  SELECT * INTO p FROM public.inspect_control_parameters
   WHERE id=t.control_parameter_id AND inspect_organisation_id=t.inspect_organisation_id
     AND establishment_id=t.establishment_id AND plan_id=t.plan_id AND plan_version_id=t.plan_version_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Parâmetro do plano indisponível' USING ERRCODE='23503'; END IF;
  IF _result_override IS NOT NULL THEN
    IF length(btrim(coalesce(_comment,'')))<3 THEN RAISE EXCEPTION 'Indique o motivo do resultado' USING ERRCODE='22023'; END IF;
    v_status:=_result_override;
  ELSIF p.comparison_operator IN ('lt','lte','eq','gte','gt','between') THEN
    IF _observed_value IS NULL THEN RAISE EXCEPTION 'Valor numérico obrigatório' USING ERRCODE='22023'; END IF;
    v_status:=CASE p.comparison_operator
      WHEN 'lt' THEN CASE WHEN _observed_value<coalesce(p.lower_value,p.upper_value) THEN 'within_limit' ELSE 'deviation' END
      WHEN 'lte' THEN CASE WHEN _observed_value<=coalesce(p.lower_value,p.upper_value) THEN 'within_limit' ELSE 'deviation' END
      WHEN 'eq' THEN CASE WHEN _observed_value=coalesce(p.lower_value,p.upper_value) THEN 'within_limit' ELSE 'deviation' END
      WHEN 'gte' THEN CASE WHEN _observed_value>=coalesce(p.lower_value,p.upper_value) THEN 'within_limit' ELSE 'deviation' END
      WHEN 'gt' THEN CASE WHEN _observed_value>coalesce(p.lower_value,p.upper_value) THEN 'within_limit' ELSE 'deviation' END
      WHEN 'between' THEN CASE WHEN _observed_value BETWEEN p.lower_value AND p.upper_value THEN 'within_limit' ELSE 'deviation' END
    END;
  ELSIF p.comparison_operator='text_equals' THEN
    IF _observed_text IS NULL THEN RAISE EXCEPTION 'Valor textual obrigatório' USING ERRCODE='22023'; END IF;
    v_status:=CASE WHEN _observed_text=p.text_value THEN 'within_limit' ELSE 'deviation' END;
  ELSE
    IF length(btrim(coalesce(_observed_text,'')))=0 THEN RAISE EXCEPTION 'Registe o resultado observado' USING ERRCODE='22023'; END IF;
    v_status:='within_limit';
  END IF;
  v_snapshot:=jsonb_build_object('parameter_id',p.id,'parameter_name',p.parameter_name,
    'comparison_operator',p.comparison_operator,'lower_value',p.lower_value,'upper_value',p.upper_value,
    'text_value',p.text_value,'unit_code',p.unit_code,'limit_class',p.limit_class,
    'source_reference',p.source_reference,'source_version',p.source_version,
    'plan_version_id',p.plan_version_id);
  INSERT INTO public.inspect_monitoring_records(
    inspect_organisation_id,establishment_id,task_id,monitoring_control_id,plan_id,plan_version_id,control_measure_id,control_parameter_id,
    observed_value,observed_text,unit_code,observed_at,recorded_by,is_retroactive,retroactive_reason,
    result_status,comment,parameter_snapshot
  ) VALUES(t.inspect_organisation_id,t.establishment_id,t.id,t.control_id,t.plan_id,t.plan_version_id,t.control_measure_id,p.id,
    _observed_value,_observed_text,p.unit_code,_observed_at,v_actor,_is_retroactive,
    CASE WHEN _is_retroactive THEN _retroactive_reason END,v_status,_comment,v_snapshot)
  RETURNING id INTO v_id;
  UPDATE public.inspect_monitoring_tasks SET status='completed',completed_at=clock_timestamp() WHERE id=t.id;
  INSERT INTO public.inspect_monitoring_record_events(
    inspect_organisation_id,establishment_id,monitoring_record_id,event_type,reason,actor_id
  ) VALUES(t.inspect_organisation_id,t.establishment_id,v_id,'submitted','Registo submetido',v_actor);
  RETURN v_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.inspect_generate_monitoring_tasks(uuid,timestamptz,timestamptz) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.inspect_submit_monitoring_record(uuid,numeric,text,text,text,timestamptz,boolean,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_generate_monitoring_tasks(uuid,timestamptz,timestamptz) TO authenticated;
GRANT EXECUTE ON FUNCTION public.inspect_submit_monitoring_record(uuid,numeric,text,text,text,timestamptz,boolean,text) TO authenticated;


CREATE OR REPLACE FUNCTION public.inspect_correct_monitoring_record(
  _record_id uuid, _observed_value numeric DEFAULT NULL, _observed_text text DEFAULT NULL,
  _comment text DEFAULT NULL, _reason text DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE r record; p jsonb; v_previous jsonb; v_next jsonb; v_status text; v_event uuid;
BEGIN
  IF auth.uid() IS NULL OR length(btrim(coalesce(_reason,'')))<3 THEN
    RAISE EXCEPTION 'Sessão e motivo de correcção obrigatórios' USING ERRCODE='42501';
  END IF;
  SELECT * INTO r FROM public.inspect_monitoring_records WHERE id=_record_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Registo não encontrado' USING ERRCODE='P0002'; END IF;
  IF NOT private.inspect_has_active_establishment_role(r.inspect_organisation_id,r.establishment_id,ARRAY['manager','haccp_responsible']::text[]) THEN
    RAISE EXCEPTION 'Só o gerente ou responsável HACCP pode corrigir registos' USING ERRCODE='42501';
  END IF;
  SELECT COALESCE(
    (SELECT new_value FROM public.inspect_monitoring_record_events
      WHERE monitoring_record_id=r.id AND event_type='corrected'
      ORDER BY occurred_at DESC LIMIT 1),
    jsonb_build_object('observed_value',r.observed_value,'observed_text',r.observed_text,
      'result_status',r.result_status,'comment',r.comment)
  ) INTO v_previous;
  p:=r.parameter_snapshot;
  IF p->>'comparison_operator' IN ('lt','lte','eq','gte','gt','between') THEN
    IF _observed_value IS NULL THEN RAISE EXCEPTION 'Valor numérico obrigatório' USING ERRCODE='22023'; END IF;
    v_status:=CASE p->>'comparison_operator'
      WHEN 'lt' THEN CASE WHEN _observed_value<coalesce((p->>'lower_value')::numeric,(p->>'upper_value')::numeric) THEN 'within_limit' ELSE 'deviation' END
      WHEN 'lte' THEN CASE WHEN _observed_value<=coalesce((p->>'lower_value')::numeric,(p->>'upper_value')::numeric) THEN 'within_limit' ELSE 'deviation' END
      WHEN 'eq' THEN CASE WHEN _observed_value=coalesce((p->>'lower_value')::numeric,(p->>'upper_value')::numeric) THEN 'within_limit' ELSE 'deviation' END
      WHEN 'gte' THEN CASE WHEN _observed_value>=coalesce((p->>'lower_value')::numeric,(p->>'upper_value')::numeric) THEN 'within_limit' ELSE 'deviation' END
      WHEN 'gt' THEN CASE WHEN _observed_value>coalesce((p->>'lower_value')::numeric,(p->>'upper_value')::numeric) THEN 'within_limit' ELSE 'deviation' END
      WHEN 'between' THEN CASE WHEN _observed_value BETWEEN (p->>'lower_value')::numeric AND (p->>'upper_value')::numeric THEN 'within_limit' ELSE 'deviation' END
    END;
  ELSIF p->>'comparison_operator'='text_equals' THEN
    IF _observed_text IS NULL THEN RAISE EXCEPTION 'Valor textual obrigatório' USING ERRCODE='22023'; END IF;
    v_status:=CASE WHEN _observed_text=p->>'text_value' THEN 'within_limit' ELSE 'deviation' END;
  ELSE
    IF length(btrim(coalesce(_observed_text,'')))=0 THEN RAISE EXCEPTION 'Resultado observado obrigatório' USING ERRCODE='22023'; END IF;
    v_status:='within_limit';
  END IF;
  v_next:=jsonb_build_object('observed_value',_observed_value,'observed_text',_observed_text,
    'result_status',v_status,'comment',_comment,'corrected_at',clock_timestamp(),'corrected_by',auth.uid());
  INSERT INTO public.inspect_monitoring_record_events(
    inspect_organisation_id,establishment_id,monitoring_record_id,event_type,previous_value,new_value,reason,actor_id
  ) VALUES(r.inspect_organisation_id,r.establishment_id,r.id,'corrected',v_previous,v_next,_reason,auth.uid())
  RETURNING id INTO v_event;
  RETURN v_event;
END;
$function$;
REVOKE ALL ON FUNCTION public.inspect_correct_monitoring_record(uuid,numeric,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_correct_monitoring_record(uuid,numeric,text,text,text) TO authenticated;

REVOKE ALL PRIVILEGES ON TABLE
 public.inspect_monitoring_controls,public.inspect_monitoring_assignments,
 public.inspect_monitoring_schedule_cursors,public.inspect_monitoring_tasks,
 public.inspect_monitoring_records,public.inspect_monitoring_record_events
FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.inspect_monitoring_controls,public.inspect_monitoring_assignments,
 public.inspect_monitoring_tasks,public.inspect_monitoring_records,public.inspect_monitoring_record_events
TO authenticated;
GRANT INSERT(inspect_organisation_id,establishment_id,plan_id,plan_version_id,control_measure_id,control_parameter_id,area_id,equipment_id,control_code,title,method,frequency_value,frequency_unit,first_due_at,due_window_minutes)
 ON public.inspect_monitoring_controls TO authenticated;
GRANT UPDATE(title,method,frequency_value,frequency_unit,first_due_at,due_window_minutes,is_active,area_id,equipment_id)
 ON public.inspect_monitoring_controls TO authenticated;
GRANT INSERT(inspect_organisation_id,establishment_id,monitoring_control_id,user_id)
 ON public.inspect_monitoring_assignments TO authenticated;
GRANT UPDATE(valid_until) ON public.inspect_monitoring_assignments TO authenticated;

ALTER TABLE public.inspect_monitoring_controls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_monitoring_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_monitoring_schedule_cursors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_monitoring_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_monitoring_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_monitoring_record_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY inspect_monitoring_controls_select ON public.inspect_monitoring_controls
 FOR SELECT TO authenticated USING(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible','staff']::text[]));
CREATE POLICY inspect_monitoring_controls_insert ON public.inspect_monitoring_controls
 FOR INSERT TO authenticated WITH CHECK(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible']::text[]));
CREATE POLICY inspect_monitoring_controls_update ON public.inspect_monitoring_controls
 FOR UPDATE TO authenticated USING(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible']::text[]))
 WITH CHECK(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible']::text[]));

CREATE POLICY inspect_monitoring_assignments_select ON public.inspect_monitoring_assignments
 FOR SELECT TO authenticated USING(
  private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible']::text[])
  OR user_id=(SELECT auth.uid()));
CREATE POLICY inspect_monitoring_assignments_insert ON public.inspect_monitoring_assignments
 FOR INSERT TO authenticated WITH CHECK(
  private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager']::text[])
  AND private.inspect_can_manage_establishment_membership(inspect_organisation_id,establishment_id,user_id,'staff','grant')
  AND EXISTS(SELECT 1 FROM public.inspect_establishment_memberships m WHERE m.inspect_organisation_id=inspect_monitoring_assignments.inspect_organisation_id
    AND m.establishment_id=inspect_monitoring_assignments.establishment_id AND m.user_id=inspect_monitoring_assignments.user_id
    AND m.role IN ('manager','haccp_responsible','staff') AND m.valid_from<=clock_timestamp()
    AND (m.valid_until IS NULL OR m.valid_until>clock_timestamp())));
CREATE POLICY inspect_monitoring_assignments_update ON public.inspect_monitoring_assignments
 FOR UPDATE TO authenticated USING(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager']::text[]))
 WITH CHECK(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager']::text[]));

CREATE POLICY inspect_monitoring_tasks_select ON public.inspect_monitoring_tasks
 FOR SELECT TO authenticated USING(
  private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible']::text[])
  OR EXISTS(SELECT 1 FROM public.inspect_monitoring_assignments a WHERE a.monitoring_control_id=inspect_monitoring_tasks.monitoring_control_id
    AND a.user_id=(SELECT auth.uid()) AND a.valid_from<=clock_timestamp() AND (a.valid_until IS NULL OR a.valid_until>clock_timestamp())));
CREATE POLICY inspect_monitoring_records_select ON public.inspect_monitoring_records
 FOR SELECT TO authenticated USING(
  private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible']::text[])
  OR recorded_by=(SELECT auth.uid()));
CREATE POLICY inspect_monitoring_record_events_select ON public.inspect_monitoring_record_events
 FOR SELECT TO authenticated USING(
  private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible']::text[])
  OR EXISTS(SELECT 1 FROM public.inspect_monitoring_records r WHERE r.id=monitoring_record_id AND r.recorded_by=(SELECT auth.uid())));

COMMENT ON TABLE public.inspect_monitoring_controls IS 'Controlos operacionais configurados por estabelecimento a partir de uma versão HACCP publicada.';
COMMENT ON TABLE public.inspect_monitoring_tasks IS 'Instâncias de controlo geradas on-demand por RPC, com chave natural idempotente.';
COMMENT ON TABLE public.inspect_monitoring_records IS 'Registos submetidos imutáveis; a regra e unidade aplicadas ficam em snapshot.';
COMMENT ON TABLE public.inspect_monitoring_record_events IS 'Histórico append-only de submissão e futuras correcções/revisões.';

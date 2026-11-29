-- FKT Inspect — cleaning plans, recurring tasks and immutable execution records.
-- Repository/CI only. Do not apply to the remote database without separate review and approval.

CREATE TABLE public.inspect_cleaning_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  plan_id uuid NOT NULL,
  plan_version_id uuid NOT NULL,
  area_id uuid NULL,
  equipment_id uuid NULL,
  code text NOT NULL CHECK(length(btrim(code)) BETWEEN 1 AND 40),
  name text NOT NULL CHECK(length(btrim(name)) BETWEEN 2 AND 160),
  method text NOT NULL CHECK(length(btrim(method)) BETWEEN 2 AND 2000),
  products_description text NULL,
  frequency_value integer NOT NULL CHECK(frequency_value>0),
  frequency_unit text NOT NULL CHECK(frequency_unit IN ('minute','hour','day','week')),
  first_due_at timestamptz NOT NULL,
  due_window_minutes integer NULL CHECK(due_window_minutes IS NULL OR due_window_minutes>0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  CONSTRAINT inspect_cleaning_plans_version_fk
    FOREIGN KEY(plan_version_id,inspect_organisation_id,establishment_id,plan_id)
    REFERENCES public.inspect_food_safety_plan_versions(id,inspect_organisation_id,establishment_id,plan_id) ON DELETE RESTRICT,
  CONSTRAINT inspect_cleaning_plans_area_fk
    FOREIGN KEY(area_id,inspect_organisation_id,establishment_id)
    REFERENCES public.inspect_areas(id,inspect_organisation_id,establishment_id) ON DELETE RESTRICT,
  CONSTRAINT inspect_cleaning_plans_equipment_fk
    FOREIGN KEY(equipment_id,inspect_organisation_id,establishment_id)
    REFERENCES public.inspect_equipment(id,inspect_organisation_id,establishment_id) ON DELETE RESTRICT,
  CONSTRAINT inspect_cleaning_plans_location_check CHECK((area_id IS NULL) <> (equipment_id IS NULL)),
  CONSTRAINT inspect_cleaning_plans_id_scope_unique UNIQUE(id,inspect_organisation_id,establishment_id),
  CONSTRAINT inspect_cleaning_plans_id_version_unique UNIQUE(id,inspect_organisation_id,establishment_id,plan_id,plan_version_id)
);
CREATE UNIQUE INDEX inspect_cleaning_plans_code_unique
  ON public.inspect_cleaning_plans(establishment_id,lower(btrim(code)));
CREATE INDEX inspect_cleaning_plans_active_idx
  ON public.inspect_cleaning_plans(inspect_organisation_id,establishment_id,is_active);

CREATE TABLE public.inspect_cleaning_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  cleaning_plan_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  valid_from timestamptz NOT NULL DEFAULT clock_timestamp(),
  valid_until timestamptz NULL,
  assigned_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT inspect_cleaning_assignments_plan_fk
    FOREIGN KEY(cleaning_plan_id,inspect_organisation_id,establishment_id)
    REFERENCES public.inspect_cleaning_plans(id,inspect_organisation_id,establishment_id) ON DELETE RESTRICT,
  CONSTRAINT inspect_cleaning_assignments_period_check CHECK(valid_until IS NULL OR valid_until>valid_from),
  CONSTRAINT inspect_cleaning_assignments_id_scope_unique UNIQUE(id,inspect_organisation_id,establishment_id)
);
CREATE UNIQUE INDEX inspect_cleaning_assignments_active_unique
  ON public.inspect_cleaning_assignments(cleaning_plan_id,user_id) WHERE valid_until IS NULL;

CREATE TABLE public.inspect_cleaning_schedule_cursors (
  cleaning_plan_id uuid PRIMARY KEY,
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  generated_through timestamptz NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT inspect_cleaning_schedule_cursors_plan_fk
    FOREIGN KEY(cleaning_plan_id,inspect_organisation_id,establishment_id)
    REFERENCES public.inspect_cleaning_plans(id,inspect_organisation_id,establishment_id) ON DELETE RESTRICT
);

CREATE TABLE public.inspect_cleaning_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  cleaning_plan_id uuid NOT NULL,
  scheduled_for timestamptz NOT NULL,
  due_until timestamptz NULL,
  status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','completed','missed','waived','cancelled')),
  waiver_reason text NULL,
  instruction_snapshot jsonb NOT NULL,
  generated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  completed_at timestamptz NULL,
  CONSTRAINT inspect_cleaning_tasks_plan_fk
    FOREIGN KEY(cleaning_plan_id,inspect_organisation_id,establishment_id)
    REFERENCES public.inspect_cleaning_plans(id,inspect_organisation_id,establishment_id) ON DELETE RESTRICT,
  CONSTRAINT inspect_cleaning_tasks_due_check CHECK(due_until IS NULL OR due_until>=scheduled_for),
  CONSTRAINT inspect_cleaning_tasks_waiver_check CHECK(status<>'waived' OR length(btrim(coalesce(waiver_reason,'')))>=3),
  CONSTRAINT inspect_cleaning_tasks_id_scope_unique UNIQUE(id,inspect_organisation_id,establishment_id),
  CONSTRAINT inspect_cleaning_tasks_id_plan_unique UNIQUE(id,inspect_organisation_id,establishment_id,cleaning_plan_id)
);
CREATE UNIQUE INDEX inspect_cleaning_tasks_plan_schedule_unique
  ON public.inspect_cleaning_tasks(cleaning_plan_id,scheduled_for);
CREATE INDEX inspect_cleaning_tasks_queue_idx
  ON public.inspect_cleaning_tasks(inspect_organisation_id,establishment_id,status,scheduled_for);

CREATE TABLE public.inspect_cleaning_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  task_id uuid NOT NULL,
  cleaning_plan_id uuid NOT NULL,
  performed_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  performed_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  result_status text NOT NULL CHECK(result_status IN ('completed','incomplete','failed')),
  products_used text NULL,
  dilution_or_method text NULL,
  comment text NULL,
  is_retroactive boolean NOT NULL DEFAULT false,
  retroactive_reason text NULL,
  instruction_snapshot jsonb NOT NULL,
  submitted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT inspect_cleaning_records_task_fk
    FOREIGN KEY(task_id,inspect_organisation_id,establishment_id,cleaning_plan_id)
    REFERENCES public.inspect_cleaning_tasks(id,inspect_organisation_id,establishment_id,cleaning_plan_id) ON DELETE RESTRICT,
  CONSTRAINT inspect_cleaning_records_plan_fk
    FOREIGN KEY(cleaning_plan_id,inspect_organisation_id,establishment_id)
    REFERENCES public.inspect_cleaning_plans(id,inspect_organisation_id,establishment_id) ON DELETE RESTRICT,
  CONSTRAINT inspect_cleaning_records_retroactive_check
    CHECK(NOT is_retroactive OR length(btrim(coalesce(retroactive_reason,'')))>=3),
  CONSTRAINT inspect_cleaning_records_id_scope_unique UNIQUE(id,inspect_organisation_id,establishment_id),
  CONSTRAINT inspect_cleaning_records_task_unique UNIQUE(task_id)
);
CREATE INDEX inspect_cleaning_records_establishment_date_idx
  ON public.inspect_cleaning_records(inspect_organisation_id,establishment_id,performed_at DESC);

CREATE TABLE public.inspect_cleaning_record_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  cleaning_record_id uuid NOT NULL,
  event_type text NOT NULL CHECK(event_type IN ('submitted','corrected','reviewed','rejected','voided')),
  previous_value jsonb NULL,
  new_value jsonb NULL,
  reason text NOT NULL CHECK(length(btrim(reason))>=3),
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT inspect_cleaning_record_events_record_fk
    FOREIGN KEY(cleaning_record_id,inspect_organisation_id,establishment_id)
    REFERENCES public.inspect_cleaning_records(id,inspect_organisation_id,establishment_id) ON DELETE RESTRICT
);

CREATE OR REPLACE FUNCTION private.inspect_guard_cleaning_plan()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public
AS $function$
DECLARE v_status text;
BEGIN
  SELECT status INTO v_status FROM public.inspect_food_safety_plan_versions
   WHERE id=NEW.plan_version_id AND plan_id=NEW.plan_id
     AND inspect_organisation_id=NEW.inspect_organisation_id AND establishment_id=NEW.establishment_id;
  IF TG_OP='INSERT' AND v_status IS DISTINCT FROM 'published' THEN
    RAISE EXCEPTION 'Planos de higienização exigem uma versão HACCP publicada' USING ERRCODE='check_violation';
  END IF;
  IF TG_OP='UPDATE' AND (
    NEW.inspect_organisation_id IS DISTINCT FROM OLD.inspect_organisation_id OR
    NEW.establishment_id IS DISTINCT FROM OLD.establishment_id OR
    NEW.plan_id IS DISTINCT FROM OLD.plan_id OR
    NEW.plan_version_id IS DISTINCT FROM OLD.plan_version_id
  ) THEN
    RAISE EXCEPTION 'A origem HACCP de um plano de higienização é imutável' USING ERRCODE='check_violation';
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_guard_cleaning_plan() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER inspect_cleaning_plans_version_guard
 BEFORE INSERT OR UPDATE ON public.inspect_cleaning_plans
 FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_cleaning_plan();

CREATE OR REPLACE FUNCTION private.inspect_guard_cleaning_record()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog
AS $function$
BEGIN
 IF TG_OP='UPDATE' OR TG_OP='DELETE' THEN
  RAISE EXCEPTION 'Execuções submetidas são imutáveis; use um evento de correcção' USING ERRCODE='check_violation';
 END IF;
 RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_guard_cleaning_record() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER inspect_cleaning_records_immutable
 BEFORE UPDATE OR DELETE ON public.inspect_cleaning_records
 FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_cleaning_record();

CREATE OR REPLACE FUNCTION public.inspect_generate_cleaning_tasks(
 _establishment_id uuid,_from timestamptz,_through timestamptz
) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE v_org uuid; v_actor uuid:=auth.uid(); c record; v_step interval;
 v_cursor timestamptz; v_seconds numeric; v_start timestamptz; v_scheduled timestamptz; v_count integer:=0;
BEGIN
 IF v_actor IS NULL OR _from IS NULL OR _through IS NULL OR _through<=_from
  OR _through-_from>interval '14 days'
  OR _from<clock_timestamp()-interval '14 days'
  OR _through>clock_timestamp()+interval '14 days' THEN
  RAISE EXCEPTION 'Janela de geração inválida (máximo de 14 dias)' USING ERRCODE='22023';
 END IF;
 SELECT e.inspect_organisation_id INTO v_org FROM public.inspect_establishments e
  WHERE e.id=_establishment_id AND e.status='active';
 IF v_org IS NULL OR NOT private.inspect_has_active_establishment_role(
  v_org,_establishment_id,ARRAY['manager','haccp_responsible','staff']::text[]) THEN
  RAISE EXCEPTION 'Sem acesso ao estabelecimento' USING ERRCODE='42501';
 END IF;
 FOR c IN
  SELECT cp.* FROM public.inspect_cleaning_plans cp
  JOIN public.inspect_food_safety_plan_versions v ON v.id=cp.plan_version_id
   AND v.plan_id=cp.plan_id AND v.inspect_organisation_id=cp.inspect_organisation_id
   AND v.establishment_id=cp.establishment_id AND v.status='published'
  WHERE cp.establishment_id=_establishment_id AND cp.is_active
 LOOP
  v_step:=CASE c.frequency_unit
   WHEN 'minute' THEN make_interval(mins=>c.frequency_value)
   WHEN 'hour' THEN make_interval(hours=>c.frequency_value)
   WHEN 'day' THEN make_interval(days=>c.frequency_value)
   WHEN 'week' THEN make_interval(days=>c.frequency_value*7)
  END;
  INSERT INTO public.inspect_cleaning_schedule_cursors(cleaning_plan_id,inspect_organisation_id,establishment_id,generated_through)
   VALUES(c.id,v_org,_establishment_id,c.first_due_at-v_step)
   ON CONFLICT(cleaning_plan_id) DO NOTHING;
  SELECT generated_through INTO v_cursor FROM public.inspect_cleaning_schedule_cursors
   WHERE cleaning_plan_id=c.id FOR UPDATE;
  v_seconds:=extract(epoch FROM v_step);
  IF v_seconds<=0 THEN RAISE EXCEPTION 'Frequência inválida' USING ERRCODE='check_violation'; END IF;
  v_start:=c.first_due_at+(
   ceil(extract(epoch FROM (GREATEST(c.first_due_at,_from,v_cursor+interval '1 microsecond')-c.first_due_at))/v_seconds)::bigint*v_step
  );
  FOR v_scheduled IN SELECT generate_series(v_start,_through,v_step)
  LOOP
   INSERT INTO public.inspect_cleaning_tasks(inspect_organisation_id,establishment_id,cleaning_plan_id,scheduled_for,due_until,instruction_snapshot)
   VALUES(v_org,_establishment_id,c.id,v_scheduled,
    CASE WHEN c.due_window_minutes IS NULL THEN NULL ELSE v_scheduled+make_interval(mins=>c.due_window_minutes) END,
    jsonb_build_object('code',c.code,'name',c.name,'method',c.method,'products_description',c.products_description,
      'area_id',c.area_id,'equipment_id',c.equipment_id,'plan_id',c.plan_id,'plan_version_id',c.plan_version_id))
   ON CONFLICT(cleaning_plan_id,scheduled_for) DO NOTHING;
   IF FOUND THEN
    v_count:=v_count+1;
    IF v_count>5000 THEN RAISE EXCEPTION 'A janela gera mais de 5000 tarefas; reduza o período ou reveja a frequência' USING ERRCODE='22023'; END IF;
   END IF;
  END LOOP;
  UPDATE public.inspect_cleaning_schedule_cursors SET generated_through=GREATEST(generated_through,_through),updated_at=clock_timestamp()
   WHERE cleaning_plan_id=c.id;
 END LOOP;
 UPDATE public.inspect_cleaning_tasks SET status='missed'
  WHERE establishment_id=_establishment_id AND status='pending'
   AND due_until IS NOT NULL AND due_until<clock_timestamp();
 RETURN v_count;
END;
$function$;

CREATE OR REPLACE FUNCTION public.inspect_submit_cleaning_record(
 _task_id uuid,_result_status text,_products_used text DEFAULT NULL,
 _dilution_or_method text DEFAULT NULL,_comment text DEFAULT NULL,
 _performed_at timestamptz DEFAULT clock_timestamp(),
 _is_retroactive boolean DEFAULT false,_retroactive_reason text DEFAULT NULL
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE t record; v_actor uuid:=auth.uid(); v_id uuid;
BEGIN
 IF v_actor IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501'; END IF;
 SELECT task.*,cp.id AS plan_id_ref,cp.plan_id,cp.plan_version_id,cp.method,cp.products_description,cp.area_id,cp.equipment_id
 INTO t FROM public.inspect_cleaning_tasks task
 JOIN public.inspect_cleaning_plans cp ON cp.id=task.cleaning_plan_id
  AND cp.inspect_organisation_id=task.inspect_organisation_id AND cp.establishment_id=task.establishment_id
 WHERE task.id=_task_id AND task.status='pending' FOR UPDATE OF task;
 IF NOT FOUND THEN RAISE EXCEPTION 'Tarefa inexistente ou já encerrada' USING ERRCODE='P0002'; END IF;
 IF NOT private.inspect_has_active_establishment_role(t.inspect_organisation_id,t.establishment_id,ARRAY['manager','haccp_responsible']::text[])
  AND NOT EXISTS(SELECT 1 FROM public.inspect_cleaning_assignments a
   WHERE a.cleaning_plan_id=t.cleaning_plan_id AND a.user_id=v_actor
    AND a.valid_from<=clock_timestamp() AND (a.valid_until IS NULL OR a.valid_until>clock_timestamp())
    AND private.inspect_has_active_establishment_role(t.inspect_organisation_id,t.establishment_id,ARRAY['staff','manager','haccp_responsible']::text[]))
 THEN RAISE EXCEPTION 'A tarefa não está atribuída a este utilizador' USING ERRCODE='42501'; END IF;
 IF _result_status IS NULL OR _result_status NOT IN ('completed','incomplete','failed') OR _performed_at IS NULL
  OR (_is_retroactive AND length(btrim(coalesce(_retroactive_reason,'')))<3)
  OR (NOT _is_retroactive AND _performed_at<clock_timestamp()-interval '5 minutes')
  OR _performed_at>clock_timestamp()+interval '5 minutes'
 THEN RAISE EXCEPTION 'Resultado ou data inválidos; registo retroactivo exige justificação' USING ERRCODE='22023'; END IF;
 IF _result_status<>'completed' AND length(btrim(coalesce(_comment,'')))<3 THEN
  RAISE EXCEPTION 'Indique o motivo da execução incompleta ou falhada' USING ERRCODE='22023';
 END IF;
 INSERT INTO public.inspect_cleaning_records(inspect_organisation_id,establishment_id,task_id,cleaning_plan_id,
  performed_at,performed_by,result_status,products_used,dilution_or_method,comment,is_retroactive,retroactive_reason,instruction_snapshot)
 VALUES(t.inspect_organisation_id,t.establishment_id,t.id,t.cleaning_plan_id,_performed_at,v_actor,_result_status,
  _products_used,_dilution_or_method,_comment,_is_retroactive,CASE WHEN _is_retroactive THEN _retroactive_reason END,
  t.instruction_snapshot)
 RETURNING id INTO v_id;
 UPDATE public.inspect_cleaning_tasks SET status='completed',completed_at=clock_timestamp() WHERE id=t.id;
 INSERT INTO public.inspect_cleaning_record_events(inspect_organisation_id,establishment_id,cleaning_record_id,event_type,reason,actor_id)
 VALUES(t.inspect_organisation_id,t.establishment_id,v_id,'submitted','Execução submetida',v_actor);
 RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.inspect_correct_cleaning_record(
 _record_id uuid,_result_status text,_products_used text DEFAULT NULL,
 _dilution_or_method text DEFAULT NULL,_comment text DEFAULT NULL,_reason text DEFAULT NULL
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE r record; v_previous jsonb; v_next jsonb; v_event uuid;
BEGIN
 IF auth.uid() IS NULL OR length(btrim(coalesce(_reason,'')))<3 THEN
  RAISE EXCEPTION 'Sessão e motivo de correcção obrigatórios' USING ERRCODE='42501';
 END IF;
 SELECT * INTO r FROM public.inspect_cleaning_records WHERE id=_record_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Execução não encontrada' USING ERRCODE='P0002'; END IF;
 IF NOT private.inspect_has_active_establishment_role(r.inspect_organisation_id,r.establishment_id,ARRAY['manager','haccp_responsible']::text[]) THEN
  RAISE EXCEPTION 'Só o gerente ou responsável HACCP pode corrigir execuções' USING ERRCODE='42501';
 END IF;
 IF _result_status IS NULL OR _result_status NOT IN ('completed','incomplete','failed') THEN RAISE EXCEPTION 'Resultado inválido' USING ERRCODE='22023'; END IF;
 IF _result_status<>'completed' AND length(btrim(coalesce(_comment,'')))<3 THEN
  RAISE EXCEPTION 'Indique o motivo da correcção incompleta ou falhada' USING ERRCODE='22023';
 END IF;
 SELECT COALESCE((SELECT new_value FROM public.inspect_cleaning_record_events
  WHERE cleaning_record_id=r.id AND event_type='corrected' ORDER BY occurred_at DESC LIMIT 1),
  jsonb_build_object('result_status',r.result_status,'products_used',r.products_used,
   'dilution_or_method',r.dilution_or_method,'comment',r.comment)) INTO v_previous;
 v_next:=jsonb_build_object('result_status',_result_status,'products_used',_products_used,
  'dilution_or_method',_dilution_or_method,'comment',_comment,'corrected_at',clock_timestamp(),'corrected_by',auth.uid());
 INSERT INTO public.inspect_cleaning_record_events(inspect_organisation_id,establishment_id,cleaning_record_id,event_type,previous_value,new_value,reason,actor_id)
 VALUES(r.inspect_organisation_id,r.establishment_id,r.id,'corrected',v_previous,v_next,_reason,auth.uid())
 RETURNING id INTO v_event;
 RETURN v_event;
END;
$function$;

REVOKE ALL ON FUNCTION public.inspect_generate_cleaning_tasks(uuid,timestamptz,timestamptz) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.inspect_submit_cleaning_record(uuid,text,text,text,text,timestamptz,boolean,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.inspect_correct_cleaning_record(uuid,text,text,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_generate_cleaning_tasks(uuid,timestamptz,timestamptz) TO authenticated;
GRANT EXECUTE ON FUNCTION public.inspect_submit_cleaning_record(uuid,text,text,text,text,timestamptz,boolean,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.inspect_correct_cleaning_record(uuid,text,text,text,text,text) TO authenticated;

REVOKE ALL PRIVILEGES ON TABLE public.inspect_cleaning_plans,public.inspect_cleaning_assignments,
 public.inspect_cleaning_schedule_cursors,public.inspect_cleaning_tasks,public.inspect_cleaning_records,
 public.inspect_cleaning_record_events FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.inspect_cleaning_plans,public.inspect_cleaning_assignments,public.inspect_cleaning_tasks,
 public.inspect_cleaning_records,public.inspect_cleaning_record_events TO authenticated;
GRANT INSERT(inspect_organisation_id,establishment_id,plan_id,plan_version_id,area_id,equipment_id,code,name,method,products_description,frequency_value,frequency_unit,first_due_at,due_window_minutes)
 ON public.inspect_cleaning_plans TO authenticated;
GRANT UPDATE(name,method,products_description,frequency_value,frequency_unit,first_due_at,due_window_minutes,is_active,area_id,equipment_id)
 ON public.inspect_cleaning_plans TO authenticated;
GRANT INSERT(inspect_organisation_id,establishment_id,cleaning_plan_id,user_id) ON public.inspect_cleaning_assignments TO authenticated;
GRANT UPDATE(valid_until) ON public.inspect_cleaning_assignments TO authenticated;

ALTER TABLE public.inspect_cleaning_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_cleaning_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_cleaning_schedule_cursors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_cleaning_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_cleaning_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_cleaning_record_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY inspect_cleaning_plans_select ON public.inspect_cleaning_plans FOR SELECT TO authenticated
 USING(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible','staff']::text[]));
CREATE POLICY inspect_cleaning_plans_insert ON public.inspect_cleaning_plans FOR INSERT TO authenticated
 WITH CHECK(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible']::text[]));
CREATE POLICY inspect_cleaning_plans_update ON public.inspect_cleaning_plans FOR UPDATE TO authenticated
 USING(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible']::text[]))
 WITH CHECK(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible']::text[]));

CREATE POLICY inspect_cleaning_assignments_select ON public.inspect_cleaning_assignments FOR SELECT TO authenticated
 USING(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible']::text[]) OR user_id=(SELECT auth.uid()));
CREATE POLICY inspect_cleaning_assignments_insert ON public.inspect_cleaning_assignments FOR INSERT TO authenticated
 WITH CHECK(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager']::text[])
  AND private.inspect_can_manage_establishment_membership(inspect_organisation_id,establishment_id,user_id,'staff','grant')
  AND EXISTS(SELECT 1 FROM public.inspect_establishment_memberships m WHERE m.inspect_organisation_id=inspect_cleaning_assignments.inspect_organisation_id
   AND m.establishment_id=inspect_cleaning_assignments.establishment_id AND m.user_id=inspect_cleaning_assignments.user_id
   AND m.role IN ('manager','haccp_responsible','staff') AND m.valid_from<=clock_timestamp()
   AND (m.valid_until IS NULL OR m.valid_until>clock_timestamp())));
CREATE POLICY inspect_cleaning_assignments_update ON public.inspect_cleaning_assignments FOR UPDATE TO authenticated
 USING(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager']::text[]))
 WITH CHECK(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager']::text[]));

CREATE POLICY inspect_cleaning_tasks_select ON public.inspect_cleaning_tasks FOR SELECT TO authenticated
 USING(
  private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible']::text[])
  OR (
   private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['staff']::text[])
   AND EXISTS(
    SELECT 1 FROM public.inspect_cleaning_assignments a
    WHERE a.cleaning_plan_id=inspect_cleaning_tasks.cleaning_plan_id
      AND a.user_id=(SELECT auth.uid())
      AND a.valid_from<=clock_timestamp()
      AND (a.valid_until IS NULL OR a.valid_until>clock_timestamp())
   )
  )
 );
CREATE POLICY inspect_cleaning_records_select ON public.inspect_cleaning_records FOR SELECT TO authenticated
 USING(
  private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible']::text[])
  OR (
   performed_by=(SELECT auth.uid())
   AND private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['staff']::text[])
  )
 );
CREATE POLICY inspect_cleaning_record_events_select ON public.inspect_cleaning_record_events FOR SELECT TO authenticated
 USING(
  private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible']::text[])
  OR EXISTS(
   SELECT 1 FROM public.inspect_cleaning_records r
   WHERE r.id=cleaning_record_id
     AND r.performed_by=(SELECT auth.uid())
     AND private.inspect_has_active_establishment_role(inspect_cleaning_record_events.inspect_organisation_id,
       inspect_cleaning_record_events.establishment_id,ARRAY['staff']::text[])
  )
 );

COMMENT ON TABLE public.inspect_cleaning_plans IS 'Planos de higienização configurados por estabelecimento e ligados a uma versão HACCP publicada.';
COMMENT ON TABLE public.inspect_cleaning_tasks IS 'Tarefas recorrentes de higienização geradas on-demand com snapshot da instrução.';
COMMENT ON TABLE public.inspect_cleaning_records IS 'Execuções submetidas e imutáveis de tarefas de higienização.';
COMMENT ON TABLE public.inspect_cleaning_record_events IS 'Histórico append-only de submissão, correcção e revisão de execuções de higienização.';

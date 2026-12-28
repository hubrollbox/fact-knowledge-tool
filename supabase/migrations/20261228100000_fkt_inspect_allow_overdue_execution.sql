-- Permite executar tarefas Inspect atrasadas sem perder o registo do atraso.
-- A execução de tarefas missed exige sempre marcação retroactiva e justificação.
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
  WHERE task.id=_task_id AND task.status IN ('pending','missed') FOR UPDATE OF task;
  IF NOT FOUND THEN RAISE EXCEPTION 'Tarefa inexistente ou já encerrada' USING ERRCODE='P0002'; END IF;
  IF (t.status='missed' OR COALESCE(t.due_until,t.scheduled_for)<clock_timestamp())
    AND (NOT _is_retroactive OR length(btrim(coalesce(_retroactive_reason,'')))<3) THEN
    RAISE EXCEPTION 'A execução de uma tarefa atrasada exige registo retroactivo e justificação' USING ERRCODE='22023';
  END IF;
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
 WHERE task.id=_task_id AND task.status IN ('pending','missed') FOR UPDATE OF task;
 IF NOT FOUND THEN RAISE EXCEPTION 'Tarefa inexistente ou já encerrada' USING ERRCODE='P0002'; END IF;
 IF (t.status='missed' OR COALESCE(t.due_until,t.scheduled_for)<clock_timestamp())
    AND (NOT _is_retroactive OR length(btrim(coalesce(_retroactive_reason,'')))<3) THEN
  RAISE EXCEPTION 'A execução de uma tarefa atrasada exige registo retroactivo e justificação' USING ERRCODE='22023';
 END IF;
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

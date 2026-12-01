-- Restrict automatic generation and missed-state transitions to HACCP management roles.

CREATE OR REPLACE FUNCTION public.inspect_generate_cleaning_tasks(_establishment_id uuid, _from timestamp with time zone, _through timestamp with time zone)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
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
  v_org,_establishment_id,ARRAY['manager','haccp_responsible']::text[]) THEN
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
$function$
;

CREATE OR REPLACE FUNCTION public.inspect_generate_monitoring_tasks(_establishment_id uuid, _from timestamp with time zone, _through timestamp with time zone)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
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
    v_org,_establishment_id,ARRAY['manager','haccp_responsible']::text[]) THEN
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
$function$
;

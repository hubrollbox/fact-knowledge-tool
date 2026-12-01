-- FKT Inspect: personal, idempotent alerts for assigned monitoring and cleaning tasks.
-- Alerts are generated when an authenticated user opens the shared alert centre
-- while Inspect is the active module. No scheduler is assumed by this migration.

ALTER TABLE public.alertas DROP CONSTRAINT IF EXISTS alertas_modulo_check;
ALTER TABLE public.alertas ADD CONSTRAINT alertas_modulo_check
  CHECK (modulo = ANY (ARRAY['juridico','canil','dev','obras','inspect']::text[]));

CREATE UNIQUE INDEX IF NOT EXISTS alertas_inspect_task_dedup_idx
  ON public.alertas(workspace_id,user_id,referencia_id,referencia_tipo,tipo,data_alerta)
  WHERE modulo='inspect'
    AND user_id IS NOT NULL
    AND referencia_id IS NOT NULL
    AND referencia_tipo IN ('inspect_monitoring_tasks','inspect_cleaning_tasks')
    AND tipo IN ('tarefa_proxima','tarefa_atrasada');

CREATE OR REPLACE FUNCTION public.sincronizar_alertas_inspect()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := (SELECT auth.uid());
  v_count integer := 0;
  v_inserted integer := 0;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'É necessário iniciar sessão' USING ERRCODE='42501';
  END IF;

  -- Monitoring tasks assigned to the authenticated user.
  INSERT INTO public.alertas(
    workspace_id,user_id,modulo,tipo,titulo,descricao,data_alerta,referencia_id,referencia_tipo
  )
  SELECT org.workspace_id,v_user,'inspect',
    CASE WHEN t.status='missed' OR (t.due_until IS NOT NULL AND t.due_until < clock_timestamp()) OR (t.due_until IS NULL AND t.scheduled_for < clock_timestamp()) OR (t.due_until IS NULL AND t.scheduled_for < clock_timestamp())
      THEN 'tarefa_atrasada' ELSE 'tarefa_proxima' END,
    CASE WHEN t.status='missed' OR (t.due_until IS NOT NULL AND t.due_until < clock_timestamp()) OR (t.due_until IS NULL AND t.scheduled_for < clock_timestamp()) OR (t.due_until IS NULL AND t.scheduled_for < clock_timestamp())
      THEN 'Monitorização em atraso' ELSE 'Monitorização próxima' END,
    c.title || E'\nAgendada para: ' || to_char(t.scheduled_for AT TIME ZONE COALESCE(e.time_zone,'UTC'),'DD/MM/YYYY HH24:MI') ||
    CASE WHEN t.due_until IS NULL THEN '' ELSE E'\nPrazo: ' || to_char(t.due_until AT TIME ZONE COALESCE(e.time_zone,'UTC'),'DD/MM/YYYY HH24:MI') END,
    (t.scheduled_for AT TIME ZONE COALESCE(e.time_zone,'UTC'))::date,t.id,'inspect_monitoring_tasks'
  FROM public.inspect_monitoring_tasks t
  JOIN public.inspect_monitoring_controls c
    ON c.id=t.monitoring_control_id AND c.inspect_organisation_id=t.inspect_organisation_id
    AND c.establishment_id=t.establishment_id
  JOIN public.inspect_organisations org ON org.id=t.inspect_organisation_id
  JOIN public.inspect_establishments e ON e.id=t.establishment_id AND e.inspect_organisation_id=t.inspect_organisation_id
  JOIN public.inspect_monitoring_assignments a
    ON a.monitoring_control_id=t.monitoring_control_id
    AND a.inspect_organisation_id=t.inspect_organisation_id
    AND a.establishment_id=t.establishment_id
    AND a.user_id=v_user
    AND a.valid_from<=clock_timestamp()
    AND (a.valid_until IS NULL OR a.valid_until>clock_timestamp())
  WHERE t.status IN ('pending','missed')
    AND (
      t.status='missed'
      OR (t.due_until IS NOT NULL AND t.due_until<clock_timestamp())
      OR (t.due_until IS NULL AND t.scheduled_for<clock_timestamp())
      OR (t.scheduled_for BETWEEN clock_timestamp() AND clock_timestamp()+interval '24 hours')
    )
    AND private.inspect_has_active_establishment_role(
      t.inspect_organisation_id,t.establishment_id,ARRAY['staff','manager','haccp_responsible']::text[]
    )
  ON CONFLICT (workspace_id,user_id,referencia_id,referencia_tipo,tipo,data_alerta)
    WHERE modulo='inspect' AND user_id IS NOT NULL AND referencia_id IS NOT NULL
      AND referencia_tipo IN ('inspect_monitoring_tasks','inspect_cleaning_tasks')
      AND tipo IN ('tarefa_proxima','tarefa_atrasada')
  DO NOTHING;
  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  v_count := v_count + v_inserted;

  -- Cleaning tasks assigned to the authenticated user.
  INSERT INTO public.alertas(
    workspace_id,user_id,modulo,tipo,titulo,descricao,data_alerta,referencia_id,referencia_tipo
  )
  SELECT org.workspace_id,v_user,'inspect',
    CASE WHEN t.status='missed' OR (t.due_until IS NOT NULL AND t.due_until < clock_timestamp()) OR (t.due_until IS NULL AND t.scheduled_for < clock_timestamp()) OR (t.due_until IS NULL AND t.scheduled_for < clock_timestamp())
      THEN 'tarefa_atrasada' ELSE 'tarefa_proxima' END,
    CASE WHEN t.status='missed' OR (t.due_until IS NOT NULL AND t.due_until < clock_timestamp()) OR (t.due_until IS NULL AND t.scheduled_for < clock_timestamp()) OR (t.due_until IS NULL AND t.scheduled_for < clock_timestamp())
      THEN 'Higienização em atraso' ELSE 'Higienização próxima' END,
    p.name || E'\nAgendada para: ' || to_char(t.scheduled_for AT TIME ZONE COALESCE(e.time_zone,'UTC'),'DD/MM/YYYY HH24:MI') ||
    CASE WHEN t.due_until IS NULL THEN '' ELSE E'\nPrazo: ' || to_char(t.due_until AT TIME ZONE COALESCE(e.time_zone,'UTC'),'DD/MM/YYYY HH24:MI') END,
    (t.scheduled_for AT TIME ZONE COALESCE(e.time_zone,'UTC'))::date,t.id,'inspect_cleaning_tasks'
  FROM public.inspect_cleaning_tasks t
  JOIN public.inspect_cleaning_plans p
    ON p.id=t.cleaning_plan_id AND p.inspect_organisation_id=t.inspect_organisation_id
    AND p.establishment_id=t.establishment_id
  JOIN public.inspect_organisations org ON org.id=t.inspect_organisation_id
  JOIN public.inspect_establishments e ON e.id=t.establishment_id AND e.inspect_organisation_id=t.inspect_organisation_id
  JOIN public.inspect_cleaning_assignments a
    ON a.cleaning_plan_id=t.cleaning_plan_id
    AND a.inspect_organisation_id=t.inspect_organisation_id
    AND a.establishment_id=t.establishment_id
    AND a.user_id=v_user
    AND a.valid_from<=clock_timestamp()
    AND (a.valid_until IS NULL OR a.valid_until>clock_timestamp())
  WHERE t.status IN ('pending','missed')
    AND (
      t.status='missed'
      OR (t.due_until IS NOT NULL AND t.due_until<clock_timestamp())
      OR (t.due_until IS NULL AND t.scheduled_for<clock_timestamp())
      OR (t.scheduled_for BETWEEN clock_timestamp() AND clock_timestamp()+interval '24 hours')
    )
    AND private.inspect_has_active_establishment_role(
      t.inspect_organisation_id,t.establishment_id,ARRAY['staff','manager','haccp_responsible']::text[]
    )
  ON CONFLICT (workspace_id,user_id,referencia_id,referencia_tipo,tipo,data_alerta)
    WHERE modulo='inspect' AND user_id IS NOT NULL AND referencia_id IS NOT NULL
      AND referencia_tipo IN ('inspect_monitoring_tasks','inspect_cleaning_tasks')
      AND tipo IN ('tarefa_proxima','tarefa_atrasada')
  DO NOTHING;
  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  v_count := v_count + v_inserted;

  RETURN v_count;
END;
$function$;

REVOKE ALL ON FUNCTION public.sincronizar_alertas_inspect() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.sincronizar_alertas_inspect() TO authenticated;

COMMENT ON FUNCTION public.sincronizar_alertas_inspect() IS
  'Gera alertas pessoais idempotentes para tarefas Inspect atribuídas ao utilizador autenticado, até 24 horas antes e enquanto estiverem pendentes/atrasadas. Invocada ao abrir a central de alertas com Inspect activo; não pressupõe scheduler.';

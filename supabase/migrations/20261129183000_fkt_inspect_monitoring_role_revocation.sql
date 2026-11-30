-- FKT Inspect — enforce active establishment role for monitoring history.
-- Fixes issue #216. This policy override must run after the lifecycle policies
-- introduced by 20261129182000_fkt_inspect_lifecycle_state_authorization.sql.
-- Keep the historical daily-monitoring migration unchanged.

DROP POLICY IF EXISTS inspect_monitoring_tasks_select
  ON public.inspect_monitoring_tasks;
CREATE POLICY inspect_monitoring_tasks_select
  ON public.inspect_monitoring_tasks
  FOR SELECT TO authenticated
  USING (
    private.inspect_has_active_establishment_role(
      inspect_organisation_id, establishment_id,
      ARRAY['manager','haccp_responsible']::text[]
    )
    OR (
      private.inspect_has_active_establishment_role(
        inspect_organisation_id, establishment_id, ARRAY['staff']::text[]
      )
      AND EXISTS (
        SELECT 1
        FROM public.inspect_monitoring_assignments a
        WHERE a.monitoring_control_id = inspect_monitoring_tasks.monitoring_control_id
          AND a.inspect_organisation_id = inspect_monitoring_tasks.inspect_organisation_id
          AND a.establishment_id = inspect_monitoring_tasks.establishment_id
          AND a.user_id = (SELECT auth.uid())
          AND a.valid_from <= clock_timestamp()
          AND (a.valid_until IS NULL OR a.valid_until > clock_timestamp())
      )
    )
  );

DROP POLICY IF EXISTS inspect_monitoring_records_select
  ON public.inspect_monitoring_records;
CREATE POLICY inspect_monitoring_records_select
  ON public.inspect_monitoring_records
  FOR SELECT TO authenticated
  USING (
    private.inspect_has_active_establishment_role(
      inspect_organisation_id, establishment_id,
      ARRAY['manager','haccp_responsible']::text[]
    )
    OR (
      recorded_by = (SELECT auth.uid())
      AND private.inspect_has_active_establishment_role(
        inspect_organisation_id, establishment_id, ARRAY['staff']::text[]
      )
    )
  );

DROP POLICY IF EXISTS inspect_monitoring_record_events_select
  ON public.inspect_monitoring_record_events;
CREATE POLICY inspect_monitoring_record_events_select
  ON public.inspect_monitoring_record_events
  FOR SELECT TO authenticated
  USING (
    private.inspect_has_active_establishment_role(
      inspect_organisation_id, establishment_id,
      ARRAY['manager','haccp_responsible']::text[]
    )
    OR EXISTS (
      SELECT 1
      FROM public.inspect_monitoring_records r
      WHERE r.id = inspect_monitoring_record_events.monitoring_record_id
        AND r.inspect_organisation_id = inspect_monitoring_record_events.inspect_organisation_id
        AND r.establishment_id = inspect_monitoring_record_events.establishment_id
        AND r.recorded_by = (SELECT auth.uid())
        AND private.inspect_has_active_establishment_role(
          r.inspect_organisation_id, r.establishment_id, ARRAY['staff']::text[]
        )
    )
  );

COMMENT ON POLICY inspect_monitoring_tasks_select
  ON public.inspect_monitoring_tasks IS
  'Gestores/responsáveis activos ou colaboradores com função activa e atribuição temporal activa ao controlo.';
COMMENT ON POLICY inspect_monitoring_records_select
  ON public.inspect_monitoring_records IS
  'Gestores/responsáveis activos ou autor enquanto mantiver função Inspect staff activa no estabelecimento.';
COMMENT ON POLICY inspect_monitoring_record_events_select
  ON public.inspect_monitoring_record_events IS
  'Gestores/responsáveis activos ou autor do registo enquanto mantiver função Inspect staff activa no estabelecimento.';

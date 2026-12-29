-- Track successful user-initiated writes across operational modules for Core inactivity eligibility.
-- Module tables are listed explicitly; system events, access grants, memberships,
-- schedule cursors and audit-only projections are intentionally excluded.
BEGIN;

CREATE OR REPLACE FUNCTION private.track_workspace_core_functional_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _row jsonb;
  _workspace_id uuid;
  _inspect_organisation_id uuid;
  _establishment_id uuid;
  _actor_id uuid := auth.uid();
  _changed boolean := true;
  _occurred_at timestamptz := clock_timestamp();
BEGIN
  _row := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;

  _workspace_id := nullif(_row->>'workspace_id', '')::uuid;

  -- Inspect operational tables inherit workspace ownership through:
  -- establishment -> Inspect organisation -> FKT workspace.
  IF _workspace_id IS NULL THEN
    _inspect_organisation_id := nullif(_row->>'inspect_organisation_id', '')::uuid;
    _establishment_id := nullif(_row->>'establishment_id', '')::uuid;

    IF _inspect_organisation_id IS NULL AND _establishment_id IS NOT NULL THEN
      SELECT e.inspect_organisation_id
      INTO _inspect_organisation_id
      FROM public.inspect_establishments e
      WHERE e.id = _establishment_id;
    END IF;

    IF _inspect_organisation_id IS NOT NULL THEN
      SELECT o.workspace_id
      INTO _workspace_id
      FROM public.inspect_organisations o
      WHERE o.id = _inspect_organisation_id;
    END IF;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    _changed := (to_jsonb(NEW) - 'updated_at' - 'updated_by')
      IS DISTINCT FROM (to_jsonb(OLD) - 'updated_at' - 'updated_by');
  END IF;

  IF _workspace_id IS NOT NULL
     AND _actor_id IS NOT NULL
     AND _changed
     AND NOT private.is_fkt_global_admin()
     AND private.workspace_can_read(_workspace_id) THEN
    INSERT INTO private.workspace_core_activity_state AS activity_state (
      workspace_id, last_functional_activity_at, access_baseline_at,
      created_at, updated_at
    ) VALUES (
      _workspace_id, _occurred_at, _occurred_at, _occurred_at, _occurred_at
    )
    ON CONFLICT (workspace_id) DO UPDATE
      SET last_functional_activity_at = GREATEST(
            COALESCE(activity_state.last_functional_activity_at, '-infinity'::timestamptz),
            EXCLUDED.last_functional_activity_at
          ),
          updated_at = EXCLUDED.updated_at;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.track_workspace_core_functional_activity()
  FROM PUBLIC, anon, authenticated, service_role;

DO $module_activity_triggers$
DECLARE
  _table_name text;
BEGIN
  FOREACH _table_name IN ARRAY ARRAY[
    -- Works: user-managed operational records.
    'obras','obras_acoes','obras_acoes_anexos','obras_acoes_comentarios',
    'obras_acoes_registos','obras_acoes_verificacoes','obras_actividades',
    'obras_actividades_dependencias','obras_documentos','obras_documentos_ligacoes',
    'obras_execucoes','obras_execucoes_linhas','obras_formularios',
    'obras_formularios_respostas','obras_fotos','obras_medicao_execucao_reconciliacoes',
    'obras_medicao_referencias','obras_medicoes','obras_medicoes_linhas',
    'obras_ocorrencia_analises','obras_ocorrencia_causas','obras_ocorrencia_factos',
    'obras_ocorrencia_reaberturas','obras_ocorrencia_referencias','obras_ocorrencias',
    'obras_ocorrencias_relacoes','obras_orcamento_aprovacoes','obras_orcamento_custos',
    'obras_orcamento_linhas','obras_orcamento_variacao_documentos',
    'obras_orcamento_variacao_linhas','obras_orcamento_variacoes',
    'obras_orcamento_versoes','obras_orcamentos','obras_recepcoes','obras_visitas',

    -- Jurídico: processes, facts, documents, questions and conclusions.
    'juridico_actos_processuais','juridico_aplicacoes','juridico_aplicacoes_factos',
    'juridico_aplicacoes_fontes','juridico_clientes','juridico_conclusoes',
    'juridico_conflito_pesquisas','juridico_documentos','juridico_factos',
    'juridico_factos_documentos','juridico_factos_partes','juridico_fontes',
    'juridico_partes','juridico_prazos','juridico_processos','juridico_questoes',
    'juridico_questoes_factos','juridico_questoes_fontes',

    -- Perito: cases, inspections, observations, evidence and reports.
    'perito_analysis_entries','perito_case_participants','perito_case_properties',
    'perito_cases','perito_evidence','perito_inspection_areas','perito_inspections',
    'perito_measurements','perito_observations','perito_properties',
    'perito_record_amendments','perito_report_versions','perito_reports',

    -- Canil: animal records and operational history.
    'canil_animais','canil_cachorros','canil_ninhadas',
    'canil_registos_clinicos','canil_reservas','canil_eventos_reprodutivos',

    -- Inspect: explicit operational/configuration tables; resolve workspace
    -- through inspect_organisation_id or establishment_id.
    'inspect_areas','inspect_audit_criteria','inspect_audit_evidence',
    'inspect_audit_internal_notes','inspect_audit_measurements','inspect_audit_results',
    'inspect_audit_sections','inspect_audit_submission_amendment_items',
    'inspect_audit_submissions','inspect_audits','inspect_cleaning_plans',
    'inspect_cleaning_records','inspect_cleaning_tasks','inspect_client_establishments',
    'inspect_clients','inspect_control_measures','inspect_control_parameters',
    'inspect_equipment','inspect_establishments','inspect_food_products',
    'inspect_food_safety_plans','inspect_hazards','inspect_lot_openings',
    'inspect_lot_receipt_items','inspect_lot_transformation_inputs',
    'inspect_lot_transformations','inspect_lots','inspect_monitoring_controls',
    'inspect_monitoring_records','inspect_monitoring_tasks','inspect_nonconformities',
    'inspect_nonconformity_actions','inspect_nonconformity_evidence',
    'inspect_nonconformity_sources','inspect_nonconformity_verifications',
    'inspect_organisations','inspect_parties','inspect_process_steps','inspect_processes',
    'inspect_receipt_items','inspect_receipts','inspect_record_evidence',
    'inspect_reports','inspect_suppliers',

    -- Fleet and Compliance operational tables, created by their earlier migrations.
    'fleet_assets','fleet_assignments','fleet_contracts','fleet_contract_versions',
    'fleet_events','fleet_maintenance_plans','fleet_sources',
    'compliance_profiles','compliance_treatments','compliance_treatment_revisions'
  ]
  LOOP
    IF to_regclass(format('public.%I', _table_name)) IS NOT NULL THEN
      EXECUTE format('DROP TRIGGER IF EXISTS fkt_core_activity_track ON public.%I', _table_name);
      EXECUTE format(
        'CREATE TRIGGER fkt_core_activity_track AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION private.track_workspace_core_functional_activity()',
        _table_name
      );
    END IF;
  END LOOP;
END;
$module_activity_triggers$;

COMMIT;

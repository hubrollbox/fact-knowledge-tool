-- FKT Inspect: immutable audit submission snapshots.
-- Snapshot is an internal source-of-truth. Internal notes and private storage paths
-- are deliberately excluded; external publication is a separate permissioned projection.
-- Local/CI only. Do not apply remotely without explicit approval.

CREATE TABLE public.inspect_audit_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  audit_id uuid NOT NULL,
  submission_number integer NOT NULL DEFAULT 1 CHECK (submission_number > 0),
  snapshot_schema_version integer NOT NULL DEFAULT 1 CHECK (snapshot_schema_version > 0),
  snapshot jsonb NOT NULL CHECK (snapshot <> '{}'::jsonb),
  snapshot_hash text NOT NULL CHECK (snapshot_hash ~ '^[0-9a-f]{64}$'),
  submitted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  submitted_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT inspect_audit_submissions_audit_scope_fk
    FOREIGN KEY (audit_id,inspect_organisation_id,establishment_id)
    REFERENCES public.inspect_audits(id,inspect_organisation_id,establishment_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_audit_submissions_audit_number_unique
    UNIQUE (audit_id,submission_number),
  CONSTRAINT inspect_audit_submissions_id_scope_unique
    UNIQUE (id,audit_id,inspect_organisation_id)
);

CREATE INDEX inspect_audit_submissions_org_establishment_idx
  ON public.inspect_audit_submissions(inspect_organisation_id,establishment_id,submitted_at DESC);

ALTER TABLE public.inspect_audit_submissions ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.inspect_audit_submissions FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.inspect_audit_submissions TO authenticated;

CREATE POLICY inspect_audit_submissions_select_internal
  ON public.inspect_audit_submissions FOR SELECT TO authenticated
  USING (
    private.inspect_is_audit_workspace_manager(audit_id)
    OR private.inspect_has_active_audit_assignment(
      audit_id,ARRAY['auditor','reviewer','observer']
    )
  );

CREATE OR REPLACE FUNCTION private.inspect_guard_audit_submission_immutable()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'A submissão é imutável; emendas futuras serão novos registos'
    USING ERRCODE='check_violation';
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_guard_audit_submission_immutable() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER inspect_audit_submissions_immutable
  BEFORE UPDATE OR DELETE ON public.inspect_audit_submissions
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_audit_submission_immutable();

CREATE OR REPLACE FUNCTION private.inspect_submit_audit(_audit_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _audit public.inspect_audits%ROWTYPE;
  _template jsonb;
  _results jsonb;
  _measurements jsonb;
  _evidence jsonb;
  _snapshot jsonb;
  _hash text;
  _submission_id uuid;
BEGIN
  IF _actor IS NULL THEN
    RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501';
  END IF;

  SELECT * INTO _audit
  FROM public.inspect_audits a
  WHERE a.id=_audit_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Auditoria inexistente' USING ERRCODE='P0002';
  END IF;
  IF _audit.status <> 'approved' THEN
    RAISE EXCEPTION 'Só uma auditoria aprovada pode ser submetida'
      USING ERRCODE='check_violation';
  END IF;
  IF NOT private.inspect_is_audit_workspace_manager(_audit_id) THEN
    RAISE EXCEPTION 'Só owner/admin da organização pode emitir a submissão'
      USING ERRCODE='42501';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.inspect_audit_submissions s WHERE s.audit_id=_audit_id
  ) THEN
    RAISE EXCEPTION 'A auditoria já tem uma submissão; use o fluxo de adenda'
      USING ERRCODE='23505';
  END IF;

  SELECT v.snapshot INTO _template
  FROM public.inspect_audit_template_versions v
  WHERE v.id=_audit.template_version_id
    AND v.inspect_organisation_id=_audit.inspect_organisation_id
    AND v.status IN ('published','retired');
  IF _template IS NULL OR _template='{}'::jsonb THEN
    RAISE EXCEPTION 'A versão publicada do modelo não tem snapshot válido'
      USING ERRCODE='check_violation';
  END IF;

  SELECT coalesce(jsonb_agg(
    jsonb_build_object(
      'criterion',jsonb_build_object(
        'id',c.id,'code',c.code,'title',c.title,'guidance',c.guidance,
        'response_type',c.response_type,'is_mandatory',c.is_mandatory,
        'applicability_rule',c.applicability_rule,
        'reference_source',c.reference_source,'reference_locator',c.reference_locator,
        'reference_version',c.reference_version,'applicability_note',c.applicability_note,
        'section',jsonb_build_object('code',sec.code,'title',sec.title,'sort_order',sec.sort_order)
      ),
      'result',jsonb_build_object(
        'id',r.id,'status',r.result_status,'observation',r.observation,
        'justification',r.justification,'created_at',r.created_at,'created_by',r.created_by,
        'updated_at',r.updated_at,'updated_by',r.updated_by
      )
    ) ORDER BY sec.sort_order,c.code
  ),'[]'::jsonb)
  INTO _results
  FROM public.inspect_audit_criteria c
  JOIN public.inspect_audit_sections sec
    ON sec.id=c.section_id
   AND sec.template_version_id=c.template_version_id
   AND sec.inspect_organisation_id=c.inspect_organisation_id
  LEFT JOIN public.inspect_audit_results r
    ON r.criterion_id=c.id AND r.audit_id=_audit_id
  WHERE c.template_version_id=_audit.template_version_id
    AND c.inspect_organisation_id=_audit.inspect_organisation_id;

  IF EXISTS (
    SELECT 1
    FROM public.inspect_audit_criteria c
    LEFT JOIN public.inspect_audit_results r
      ON r.criterion_id=c.id AND r.audit_id=_audit_id
    WHERE c.template_version_id=_audit.template_version_id
      AND c.inspect_organisation_id=_audit.inspect_organisation_id
      AND c.is_mandatory AND r.id IS NULL
  ) THEN
    RAISE EXCEPTION 'Existem critérios obrigatórios sem resultado'
      USING ERRCODE='check_violation';
  END IF;

  SELECT coalesce(jsonb_agg(
    jsonb_build_object(
      'result_id',m.audit_result_id,'parameter_name',m.parameter_name,
      'value',m.numeric_value,'unit',m.unit_code,'measured_at',m.measured_at,
      'equipment',m.equipment_label,'location',m.location_label,
      'rule_reference',m.rule_reference,'rule_version',m.rule_version,
      'applicable_limit',m.applicable_limit,'recorded_at',m.recorded_at,
      'recorded_by',m.created_by
    ) ORDER BY m.measured_at,m.id
  ),'[]'::jsonb)
  INTO _measurements
  FROM public.inspect_audit_measurements m
  WHERE m.audit_id=_audit_id
    AND m.inspect_organisation_id=_audit.inspect_organisation_id;

  SELECT coalesce(jsonb_agg(
    jsonb_build_object(
      'id',e.id,'kind',e.evidence_kind,'original_name',e.original_name,
      'mime_type',e.mime_type,'size_bytes',e.size_bytes,
      'uploaded_at',e.uploaded_at,'uploaded_by',e.uploaded_by
    ) ORDER BY e.uploaded_at,e.id
  ),'[]'::jsonb)
  INTO _evidence
  FROM public.inspect_audit_evidence e
  WHERE e.audit_id=_audit_id
    AND e.inspect_organisation_id=_audit.inspect_organisation_id;

  _snapshot := jsonb_build_object(
    'schema_version',1,
    'audit',jsonb_build_object(
      'id',_audit.id,'title',_audit.title,'scope_description',_audit.scope_description,
      'planned_at',_audit.planned_at,'started_at',_audit.started_at,
      'completed_at',_audit.completed_at,'status_before_submission',_audit.status,
      'created_at',_audit.created_at,'created_by',_audit.created_by,
      'inspect_organisation_id',_audit.inspect_organisation_id,
      'establishment_id',_audit.establishment_id,
      'contract_client_id',_audit.contract_client_id,
      'operator_name',_audit.operator_name_snapshot,
      'operator_tax_identifier',_audit.operator_tax_identifier_snapshot,
      'operator_identity_pending_reason',_audit.operator_identity_pending_reason
    ),
    'template',jsonb_build_object(
      'template_version_id',_audit.template_version_id,
      'snapshot',_template
    ),
    'results',_results,
    'measurements',_measurements,
    'evidence',_evidence,
    'exclusions',jsonb_build_array('inspect_audit_internal_notes','storage_path','access_tokens')
  );

  _hash := encode(extensions.digest(convert_to(_snapshot::text,'UTF8'),'sha256'),'hex');

  INSERT INTO public.inspect_audit_submissions(
    inspect_organisation_id,establishment_id,audit_id,submission_number,
    snapshot_schema_version,snapshot,snapshot_hash,submitted_by
  ) VALUES (
    _audit.inspect_organisation_id,_audit.establishment_id,_audit.id,1,
    1,_snapshot,_hash,_actor
  ) RETURNING id INTO _submission_id;

  INSERT INTO public.inspect_audit_state_events(
    inspect_organisation_id,audit_id,from_status,to_status,actor_id,reason,transaction_id
  ) VALUES (
    _audit.inspect_organisation_id,_audit.id,'approved','submitted',_actor,
    'Submissão emitida com snapshot imutável',txid_current()
  );

  UPDATE public.inspect_audits
  SET status='submitted',submitted_at=clock_timestamp()
  WHERE id=_audit_id;

  RETURN _submission_id;
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_submit_audit(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.inspect_submit_audit(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.inspect_submit_audit(_audit_id uuid)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.inspect_submit_audit(_audit_id);
$function$;
REVOKE ALL ON FUNCTION public.inspect_submit_audit(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_submit_audit(uuid) TO authenticated;

COMMENT ON TABLE public.inspect_audit_submissions IS
  'Snapshot interno imutável da auditoria aprovada; notas internas e paths privados ficam excluídos. Emendas são novas versões.';
COMMENT ON FUNCTION public.inspect_submit_audit(uuid) IS
  'Emite a primeira submissão após aprovação, calcula hash SHA-256 e transita atomicamente a auditoria para submitted.';

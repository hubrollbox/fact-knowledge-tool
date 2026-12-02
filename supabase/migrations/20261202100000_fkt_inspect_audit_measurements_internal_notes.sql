-- FKT Inspect: criterion measurements and strictly internal audit notes.
-- Local/CI only. Do not apply to the remote Supabase project without explicit approval.

CREATE TABLE public.inspect_audit_measurements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  audit_id uuid NOT NULL,
  audit_result_id uuid NOT NULL,
  parameter_name text NOT NULL
    CHECK (length(btrim(parameter_name)) BETWEEN 2 AND 160),
  numeric_value numeric NOT NULL
    CHECK (numeric_value::text NOT IN ('NaN','Infinity','-Infinity')),
  unit_code text NOT NULL
    CHECK (length(btrim(unit_code)) BETWEEN 1 AND 32),
  equipment_label text NULL
    CHECK (equipment_label IS NULL OR length(equipment_label) <= 160),
  location_label text NULL
    CHECK (location_label IS NULL OR length(location_label) <= 160),
  measured_at timestamptz NOT NULL,
  rule_reference text NULL
    CHECK (rule_reference IS NULL OR length(rule_reference) <= 1000),
  rule_version text NULL
    CHECK (rule_version IS NULL OR length(rule_version) <= 160),
  applicable_limit text NULL
    CHECK (applicable_limit IS NULL OR length(applicable_limit) <= 1000),
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  created_by uuid NOT NULL DEFAULT auth.uid()
    REFERENCES auth.users(id) ON DELETE RESTRICT,
  CONSTRAINT inspect_audit_measurements_result_scope_fk
    FOREIGN KEY (audit_result_id,audit_id,inspect_organisation_id)
    REFERENCES public.inspect_audit_results(id,audit_id,inspect_organisation_id)
    ON DELETE RESTRICT
);

CREATE INDEX inspect_audit_measurements_audit_measured_idx
  ON public.inspect_audit_measurements(audit_id,measured_at DESC);
CREATE INDEX inspect_audit_measurements_result_measured_idx
  ON public.inspect_audit_measurements(audit_result_id,measured_at DESC);
CREATE INDEX inspect_audit_measurements_org_parameter_measured_idx
  ON public.inspect_audit_measurements(inspect_organisation_id,parameter_name,measured_at DESC);

CREATE TABLE public.inspect_audit_internal_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  audit_id uuid NOT NULL,
  note text NOT NULL
    CHECK (length(btrim(note)) BETWEEN 3 AND 10000),
  classification text NULL
    CHECK (classification IS NULL OR length(btrim(classification)) BETWEEN 1 AND 80),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  created_by uuid NOT NULL DEFAULT auth.uid()
    REFERENCES auth.users(id) ON DELETE RESTRICT,
  CONSTRAINT inspect_audit_internal_notes_audit_scope_fk
    FOREIGN KEY (audit_id,inspect_organisation_id)
    REFERENCES public.inspect_audits(id,inspect_organisation_id)
    ON DELETE RESTRICT
);

CREATE INDEX inspect_audit_internal_notes_audit_created_idx
  ON public.inspect_audit_internal_notes(audit_id,created_at DESC);

CREATE OR REPLACE FUNCTION private.inspect_can_access_internal_audit_notes(_audit_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.inspect_has_active_audit_assignment(
    _audit_id,ARRAY['auditor','reviewer']
  );
$function$;

REVOKE ALL ON FUNCTION private.inspect_can_access_internal_audit_notes(uuid)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.inspect_can_access_internal_audit_notes(uuid)
  TO authenticated;

CREATE OR REPLACE FUNCTION private.inspect_guard_audit_measurement()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501';
  END IF;
  IF TG_OP='INSERT' THEN
    IF NOT private.inspect_can_edit_audit_results(NEW.audit_id) THEN
      RAISE EXCEPTION 'Apenas o auditor atribuído pode registar medições nesta fase'
        USING ERRCODE='42501';
    END IF;
    NEW.created_by := auth.uid();
    NEW.recorded_at := clock_timestamp();
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'As medições são imutáveis; registe uma nova medição para corrigir'
    USING ERRCODE='check_violation';
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_guard_audit_measurement()
  FROM PUBLIC,anon,authenticated;
CREATE TRIGGER inspect_audit_measurements_immutable
  BEFORE INSERT OR UPDATE OR DELETE ON public.inspect_audit_measurements
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_audit_measurement();

CREATE OR REPLACE FUNCTION private.inspect_guard_audit_internal_note()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
DECLARE
  _audit_status text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501';
  END IF;
  IF TG_OP='INSERT' THEN
    IF NOT private.inspect_can_access_internal_audit_notes(NEW.audit_id) THEN
      RAISE EXCEPTION 'Apenas auditor ou revisor atribuído pode criar notas internas'
        USING ERRCODE='42501';
    END IF;
    SELECT status INTO _audit_status
    FROM public.inspect_audits WHERE id=NEW.audit_id;
    IF _audit_status NOT IN ('in_progress','in_review','changes_requested') THEN
      RAISE EXCEPTION 'A auditoria não aceita novas notas neste estado'
        USING ERRCODE='check_violation';
    END IF;
    NEW.created_by := auth.uid();
    NEW.created_at := clock_timestamp();
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'As notas internas são imutáveis; acrescente uma nova nota'
    USING ERRCODE='check_violation';
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_guard_audit_internal_note()
  FROM PUBLIC,anon,authenticated;
CREATE TRIGGER inspect_audit_internal_notes_immutable
  BEFORE INSERT OR UPDATE OR DELETE ON public.inspect_audit_internal_notes
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_audit_internal_note();

ALTER TABLE public.inspect_audit_measurements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_audit_internal_notes ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE
  public.inspect_audit_measurements,
  public.inspect_audit_internal_notes
FROM PUBLIC,anon,authenticated;

GRANT SELECT ON TABLE
  public.inspect_audit_measurements,
  public.inspect_audit_internal_notes
TO authenticated;

GRANT INSERT (
  inspect_organisation_id,audit_id,audit_result_id,parameter_name,numeric_value,
  unit_code,equipment_label,location_label,measured_at,rule_reference,rule_version,
  applicable_limit
) ON public.inspect_audit_measurements TO authenticated;

GRANT INSERT (
  inspect_organisation_id,audit_id,note,classification
) ON public.inspect_audit_internal_notes TO authenticated;

CREATE POLICY inspect_audit_measurements_select_assigned
  ON public.inspect_audit_measurements FOR SELECT TO authenticated
  USING (
    private.inspect_has_active_audit_assignment(
      audit_id,ARRAY['auditor','reviewer','observer']
    )
  );

CREATE POLICY inspect_audit_measurements_insert_auditor
  ON public.inspect_audit_measurements FOR INSERT TO authenticated
  WITH CHECK (private.inspect_can_edit_audit_results(audit_id));

CREATE POLICY inspect_audit_internal_notes_select_auditor_reviewer
  ON public.inspect_audit_internal_notes FOR SELECT TO authenticated
  USING (private.inspect_can_access_internal_audit_notes(audit_id));

CREATE POLICY inspect_audit_internal_notes_insert_auditor_reviewer
  ON public.inspect_audit_internal_notes FOR INSERT TO authenticated
  WITH CHECK (private.inspect_can_access_internal_audit_notes(audit_id));

COMMENT ON TABLE public.inspect_audit_measurements IS
  'Medições imutáveis associadas a um resultado de critério; valor e unidade são obrigatórios e os limites/regra são contextuais, nunca universais.';
COMMENT ON TABLE public.inspect_audit_internal_notes IS
  'Notas internas imutáveis, visíveis apenas a auditor/reviewer com atribuição activa; nunca integrar em projecções externas.';
COMMENT ON COLUMN public.inspect_audit_measurements.recorded_at IS
  'Instante de registo no servidor; distinto de measured_at, que representa o instante declarado da recolha.';
COMMENT ON COLUMN public.inspect_audit_internal_notes.classification IS
  'Etiqueta descritiva opcional; não concede nem altera permissões.';

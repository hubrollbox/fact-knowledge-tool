-- FKT Inspect — HACCP plan foundation.
-- Draft plans and normalized, version-scoped content only.
-- Publication/approval is deliberately not exposed until its transactional RPC is implemented.
SET search_path TO public, extensions;

CREATE TABLE public.inspect_food_safety_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  plan_code text NOT NULL CHECK (length(btrim(plan_code)) BETWEEN 1 AND 40),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 2 AND 180),
  scope_description text NULL,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','active','suspended','archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  CONSTRAINT inspect_food_safety_plans_establishment_fk
    FOREIGN KEY (establishment_id, inspect_organisation_id)
    REFERENCES public.inspect_establishments (id, inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_food_safety_plans_id_scope_unique
    UNIQUE (id, inspect_organisation_id, establishment_id),
  CONSTRAINT inspect_food_safety_plans_establishment_code_unique
    UNIQUE (establishment_id, plan_code)
);

CREATE TABLE public.inspect_food_safety_plan_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  plan_id uuid NOT NULL,
  version_number integer NOT NULL CHECK (version_number > 0),
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','in_review','approved','published','superseded','withdrawn')),
  version_note text NULL,
  valid_from timestamptz NULL,
  valid_until timestamptz NULL,
  prepared_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  approved_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  approved_at timestamptz NULL,
  external_validator_name text NULL,
  external_validator_qualification text NULL,
  snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  content_hash text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  CONSTRAINT inspect_food_safety_plan_versions_plan_fk
    FOREIGN KEY (plan_id, inspect_organisation_id, establishment_id)
    REFERENCES public.inspect_food_safety_plans (id, inspect_organisation_id, establishment_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_food_safety_plan_versions_plan_number_unique
    UNIQUE (plan_id, version_number),
  CONSTRAINT inspect_food_safety_plan_versions_id_scope_unique
    UNIQUE (id, inspect_organisation_id, establishment_id, plan_id),
  CONSTRAINT inspect_food_safety_plan_versions_valid_period_check
    CHECK (valid_until IS NULL OR valid_from IS NULL OR valid_until > valid_from),
  CONSTRAINT inspect_food_safety_plan_versions_approval_check
    CHECK ((approved_at IS NULL AND approved_by IS NULL) OR (approved_at IS NOT NULL AND approved_by IS NOT NULL))
);

CREATE UNIQUE INDEX inspect_food_safety_plan_versions_one_published
  ON public.inspect_food_safety_plan_versions (plan_id)
  WHERE status = 'published';

CREATE TABLE public.inspect_processes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  plan_id uuid NOT NULL,
  plan_version_id uuid NOT NULL,
  code text NOT NULL CHECK (length(btrim(code)) BETWEEN 1 AND 40),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 2 AND 160),
  description text NULL,
  sequence_no integer NOT NULL DEFAULT 0 CHECK (sequence_no >= 0),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  CONSTRAINT inspect_processes_version_fk
    FOREIGN KEY (plan_version_id, inspect_organisation_id, establishment_id, plan_id)
    REFERENCES public.inspect_food_safety_plan_versions (id, inspect_organisation_id, establishment_id, plan_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_processes_id_scope_unique
    UNIQUE (id, inspect_organisation_id, establishment_id, plan_id, plan_version_id),
  CONSTRAINT inspect_processes_version_code_unique
    UNIQUE (plan_version_id, code)
);

CREATE TABLE public.inspect_process_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  plan_id uuid NOT NULL,
  plan_version_id uuid NOT NULL,
  process_id uuid NOT NULL,
  step_code text NOT NULL CHECK (length(btrim(step_code)) BETWEEN 1 AND 40),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 2 AND 160),
  description text NULL,
  sequence_no integer NOT NULL DEFAULT 0 CHECK (sequence_no >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  CONSTRAINT inspect_process_steps_process_fk
    FOREIGN KEY (process_id, inspect_organisation_id, establishment_id, plan_id, plan_version_id)
    REFERENCES public.inspect_processes (id, inspect_organisation_id, establishment_id, plan_id, plan_version_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_process_steps_id_scope_unique
    UNIQUE (id, inspect_organisation_id, establishment_id, plan_id, plan_version_id),
  CONSTRAINT inspect_process_steps_version_code_unique
    UNIQUE (plan_version_id, step_code)
);

CREATE TABLE public.inspect_hazards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  plan_id uuid NOT NULL,
  plan_version_id uuid NOT NULL,
  process_step_id uuid NOT NULL,
  hazard_category text NOT NULL CHECK (hazard_category IN ('biological','chemical','physical','allergen','other')),
  description text NOT NULL CHECK (length(btrim(description)) BETWEEN 3 AND 2000),
  cause text NULL,
  severity_basis text NULL,
  likelihood_basis text NULL,
  risk_assessment text NULL,
  significance_decision text NOT NULL DEFAULT 'pending'
    CHECK (significance_decision IN ('significant','not_significant','pending')),
  decision_justification text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  CONSTRAINT inspect_hazards_step_fk
    FOREIGN KEY (process_step_id, inspect_organisation_id, establishment_id, plan_id, plan_version_id)
    REFERENCES public.inspect_process_steps (id, inspect_organisation_id, establishment_id, plan_id, plan_version_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_hazards_id_scope_unique
    UNIQUE (id, inspect_organisation_id, establishment_id, plan_id, plan_version_id)
);

CREATE TABLE public.inspect_control_measures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  plan_id uuid NOT NULL,
  plan_version_id uuid NOT NULL,
  hazard_id uuid NOT NULL,
  measure_type text NOT NULL CHECK (measure_type IN ('prerequisite','operational_prerequisite','ccp','other')),
  description text NOT NULL CHECK (length(btrim(description)) BETWEEN 3 AND 2000),
  responsible_role text NULL,
  verification_method text NULL,
  corrective_reference text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  CONSTRAINT inspect_control_measures_hazard_fk
    FOREIGN KEY (hazard_id, inspect_organisation_id, establishment_id, plan_id, plan_version_id)
    REFERENCES public.inspect_hazards (id, inspect_organisation_id, establishment_id, plan_id, plan_version_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_control_measures_id_scope_unique
    UNIQUE (id, inspect_organisation_id, establishment_id, plan_id, plan_version_id)
);

CREATE TABLE public.inspect_control_parameters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  plan_id uuid NOT NULL,
  plan_version_id uuid NOT NULL,
  control_measure_id uuid NOT NULL,
  parameter_code text NOT NULL CHECK (length(btrim(parameter_code)) BETWEEN 1 AND 40),
  parameter_name text NOT NULL CHECK (length(btrim(parameter_name)) BETWEEN 2 AND 160),
  comparison_operator text NOT NULL
    CHECK (comparison_operator IN ('lt','lte','eq','gte','gt','between','text_equals','presence')),
  lower_value numeric(12,4) NULL,
  upper_value numeric(12,4) NULL,
  text_value text NULL,
  unit_code text NULL,
  limit_class text NOT NULL CHECK (limit_class IN ('legal','guidance','validated_plan','internal')),
  source_reference text NULL,
  source_version text NULL,
  applicability text NULL,
  effective_from timestamptz NULL,
  effective_until timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  CONSTRAINT inspect_control_parameters_measure_fk
    FOREIGN KEY (control_measure_id, inspect_organisation_id, establishment_id, plan_id, plan_version_id)
    REFERENCES public.inspect_control_measures (id, inspect_organisation_id, establishment_id, plan_id, plan_version_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_control_parameters_effective_period_check
    CHECK (effective_until IS NULL OR effective_from IS NULL OR effective_until > effective_from),
  CONSTRAINT inspect_control_parameters_numeric_bounds_check
    CHECK (lower_value IS NULL OR upper_value IS NULL OR lower_value <= upper_value),
  CONSTRAINT inspect_control_parameters_value_shape_check
    CHECK (
      (lower_value IS NOT NULL OR upper_value IS NOT NULL OR text_value IS NOT NULL)
      AND (unit_code IS NULL OR lower_value IS NOT NULL OR upper_value IS NOT NULL)
    ),
  CONSTRAINT inspect_control_parameters_operator_shape_check
    CHECK (
      (comparison_operator = 'between' AND lower_value IS NOT NULL AND upper_value IS NOT NULL)
      OR (comparison_operator IN ('lt','lte','eq','gte','gt') AND (lower_value IS NOT NULL OR upper_value IS NOT NULL))
      OR (comparison_operator = 'text_equals' AND text_value IS NOT NULL)
      OR (comparison_operator = 'presence' AND text_value IS NOT NULL)
    ),
  CONSTRAINT inspect_control_parameters_id_scope_unique
    UNIQUE (id, inspect_organisation_id, establishment_id, plan_id, plan_version_id),
  CONSTRAINT inspect_control_parameters_version_code_unique
    UNIQUE (plan_version_id, parameter_code)
);

CREATE INDEX inspect_food_safety_plans_org_status_idx
  ON public.inspect_food_safety_plans (inspect_organisation_id, status, title);
CREATE INDEX inspect_food_safety_plan_versions_establishment_idx
  ON public.inspect_food_safety_plan_versions (inspect_organisation_id, establishment_id, plan_id, version_number DESC);
CREATE INDEX inspect_processes_version_sequence_idx
  ON public.inspect_processes (plan_version_id, sequence_no);
CREATE INDEX inspect_process_steps_process_sequence_idx
  ON public.inspect_process_steps (process_id, sequence_no);
CREATE INDEX inspect_hazards_step_idx
  ON public.inspect_hazards (process_step_id);
CREATE INDEX inspect_control_measures_hazard_idx
  ON public.inspect_control_measures (hazard_id);
CREATE INDEX inspect_control_parameters_measure_idx
  ON public.inspect_control_parameters (control_measure_id);

-- Prevent client-side status promotion. Approval and publication require a later
-- audited, transactional RPC; draft content cannot be rewritten after publication.
CREATE OR REPLACE FUNCTION private.inspect_guard_food_safety_plan_version()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'draft' OR NEW.approved_by IS NOT NULL OR NEW.approved_at IS NOT NULL THEN
      RAISE EXCEPTION 'As versões são criadas em rascunho; aprovação/publicação exige fluxo próprio'
        USING ERRCODE = 'check_violation';
    END IF;
    NEW.prepared_by := auth.uid();
    RETURN NEW;
  END IF;

  IF OLD.status <> 'draft' OR NEW.status IS DISTINCT FROM OLD.status
     OR NEW.plan_id IS DISTINCT FROM OLD.plan_id THEN
    RAISE EXCEPTION 'A versão publicada ou o seu estado não podem ser alterados directamente'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION private.inspect_guard_food_safety_plan_content()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
DECLARE
  _version_status text;
BEGIN
  IF TG_OP = 'UPDATE' AND (
    NEW.inspect_organisation_id IS DISTINCT FROM OLD.inspect_organisation_id
    OR NEW.establishment_id IS DISTINCT FROM OLD.establishment_id
    OR NEW.plan_id IS DISTINCT FROM OLD.plan_id
    OR NEW.plan_version_id IS DISTINCT FROM OLD.plan_version_id
  ) THEN
    RAISE EXCEPTION 'O âmbito e a versão do conteúdo são imutáveis'
      USING ERRCODE = 'check_violation';
  END IF;

  SELECT v.status INTO _version_status
  FROM public.inspect_food_safety_plan_versions v
  WHERE v.id = CASE WHEN TG_OP = 'DELETE' THEN OLD.plan_version_id ELSE NEW.plan_version_id END;

  IF _version_status IS DISTINCT FROM 'draft' THEN
    RAISE EXCEPTION 'Só é possível alterar conteúdo de versões em rascunho'
      USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION private.inspect_can_read_food_safety_plan(
  _organisation_id uuid, _establishment_id uuid
)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, auth, private
AS $function$
  SELECT private.inspect_has_active_establishment_role(
    _organisation_id, _establishment_id,
    ARRAY['manager','haccp_responsible','staff']::text[]
  );
$function$;

CREATE OR REPLACE FUNCTION private.inspect_can_edit_food_safety_plan(
  _organisation_id uuid, _establishment_id uuid
)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, auth, private
AS $function$
  SELECT private.inspect_has_active_establishment_role(
    _organisation_id, _establishment_id,
    ARRAY['manager','haccp_responsible']::text[]
  );
$function$;

REVOKE ALL ON FUNCTION private.inspect_guard_food_safety_plan_version() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.inspect_guard_food_safety_plan_content() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.inspect_can_read_food_safety_plan(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.inspect_can_edit_food_safety_plan(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.inspect_can_read_food_safety_plan(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_can_edit_food_safety_plan(uuid, uuid) TO authenticated;

CREATE TRIGGER inspect_food_safety_plan_versions_guard
  BEFORE INSERT OR UPDATE ON public.inspect_food_safety_plan_versions
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_food_safety_plan_version();

CREATE TRIGGER inspect_food_safety_plans_actor_fields
  BEFORE INSERT OR UPDATE ON public.inspect_food_safety_plans
  FOR EACH ROW EXECUTE FUNCTION private.inspect_set_actor_fields();
CREATE TRIGGER inspect_food_safety_plan_versions_actor_fields
  BEFORE INSERT ON public.inspect_food_safety_plan_versions
  FOR EACH ROW EXECUTE FUNCTION private.inspect_set_actor_fields();

CREATE TRIGGER inspect_processes_actor_fields
  BEFORE INSERT OR UPDATE ON public.inspect_processes
  FOR EACH ROW EXECUTE FUNCTION private.inspect_set_actor_fields();
CREATE TRIGGER inspect_processes_content_guard
  BEFORE UPDATE OR DELETE ON public.inspect_processes
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_food_safety_plan_content();

CREATE TRIGGER inspect_process_steps_actor_fields
  BEFORE INSERT OR UPDATE ON public.inspect_process_steps
  FOR EACH ROW EXECUTE FUNCTION private.inspect_set_actor_fields();
CREATE TRIGGER inspect_process_steps_content_guard
  BEFORE UPDATE OR DELETE ON public.inspect_process_steps
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_food_safety_plan_content();

CREATE TRIGGER inspect_hazards_actor_fields
  BEFORE INSERT OR UPDATE ON public.inspect_hazards
  FOR EACH ROW EXECUTE FUNCTION private.inspect_set_actor_fields();
CREATE TRIGGER inspect_hazards_content_guard
  BEFORE UPDATE OR DELETE ON public.inspect_hazards
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_food_safety_plan_content();

CREATE TRIGGER inspect_control_measures_actor_fields
  BEFORE INSERT OR UPDATE ON public.inspect_control_measures
  FOR EACH ROW EXECUTE FUNCTION private.inspect_set_actor_fields();
CREATE TRIGGER inspect_control_measures_content_guard
  BEFORE UPDATE OR DELETE ON public.inspect_control_measures
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_food_safety_plan_content();

CREATE TRIGGER inspect_control_parameters_actor_fields
  BEFORE INSERT OR UPDATE ON public.inspect_control_parameters
  FOR EACH ROW EXECUTE FUNCTION private.inspect_set_actor_fields();
CREATE TRIGGER inspect_control_parameters_content_guard
  BEFORE UPDATE OR DELETE ON public.inspect_control_parameters
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_food_safety_plan_content();

DO $grant$
DECLARE
  _table text;
BEGIN
  FOREACH _table IN ARRAY ARRAY[
    'inspect_food_safety_plans','inspect_food_safety_plan_versions','inspect_processes',
    'inspect_process_steps','inspect_hazards','inspect_control_measures','inspect_control_parameters'
  ] LOOP
    EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE public.%I FROM PUBLIC, anon, authenticated', _table);
    EXECUTE format('GRANT SELECT ON TABLE public.%I TO authenticated', _table);
  END LOOP;
END;
$grant$;

GRANT INSERT (inspect_organisation_id, establishment_id, plan_code, title, scope_description)
  ON public.inspect_food_safety_plans TO authenticated;
GRANT UPDATE (title, scope_description)
  ON public.inspect_food_safety_plans TO authenticated;

GRANT INSERT (inspect_organisation_id, establishment_id, plan_id, version_number, version_note, valid_from, external_validator_name, external_validator_qualification)
  ON public.inspect_food_safety_plan_versions TO authenticated;
GRANT UPDATE (version_note, valid_from, valid_until, external_validator_name, external_validator_qualification, snapshot, content_hash)
  ON public.inspect_food_safety_plan_versions TO authenticated;

GRANT INSERT (inspect_organisation_id, establishment_id, plan_id, plan_version_id, code, name, description, sequence_no, status)
  ON public.inspect_processes TO authenticated;
GRANT UPDATE (code, name, description, sequence_no, status)
  ON public.inspect_processes TO authenticated;
GRANT INSERT (inspect_organisation_id, establishment_id, plan_id, plan_version_id, process_id, step_code, name, description, sequence_no)
  ON public.inspect_process_steps TO authenticated;
GRANT UPDATE (step_code, name, description, sequence_no)
  ON public.inspect_process_steps TO authenticated;
GRANT INSERT (inspect_organisation_id, establishment_id, plan_id, plan_version_id, process_step_id, hazard_category, description, cause, severity_basis, likelihood_basis, risk_assessment, significance_decision, decision_justification)
  ON public.inspect_hazards TO authenticated;
GRANT UPDATE (hazard_category, description, cause, severity_basis, likelihood_basis, risk_assessment, significance_decision, decision_justification)
  ON public.inspect_hazards TO authenticated;
GRANT INSERT (inspect_organisation_id, establishment_id, plan_id, plan_version_id, hazard_id, measure_type, description, responsible_role, verification_method, corrective_reference)
  ON public.inspect_control_measures TO authenticated;
GRANT UPDATE (measure_type, description, responsible_role, verification_method, corrective_reference)
  ON public.inspect_control_measures TO authenticated;
GRANT INSERT (inspect_organisation_id, establishment_id, plan_id, plan_version_id, control_measure_id, parameter_code, parameter_name, comparison_operator, lower_value, upper_value, text_value, unit_code, limit_class, source_reference, source_version, applicability, effective_from, effective_until)
  ON public.inspect_control_parameters TO authenticated;
GRANT UPDATE (parameter_code, parameter_name, comparison_operator, lower_value, upper_value, text_value, unit_code, limit_class, source_reference, source_version, applicability, effective_from, effective_until)
  ON public.inspect_control_parameters TO authenticated;

ALTER TABLE public.inspect_food_safety_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_food_safety_plan_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_processes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_process_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_hazards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_control_measures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_control_parameters ENABLE ROW LEVEL SECURITY;

CREATE POLICY inspect_food_safety_plans_select ON public.inspect_food_safety_plans
  FOR SELECT TO authenticated
  USING (private.inspect_can_read_food_safety_plan(inspect_organisation_id, establishment_id));
CREATE POLICY inspect_food_safety_plans_insert ON public.inspect_food_safety_plans
  FOR INSERT TO authenticated
  WITH CHECK (private.inspect_can_edit_food_safety_plan(inspect_organisation_id, establishment_id));
CREATE POLICY inspect_food_safety_plans_update ON public.inspect_food_safety_plans
  FOR UPDATE TO authenticated
  USING (private.inspect_can_edit_food_safety_plan(inspect_organisation_id, establishment_id))
  WITH CHECK (private.inspect_can_edit_food_safety_plan(inspect_organisation_id, establishment_id));

CREATE POLICY inspect_food_safety_plan_versions_select ON public.inspect_food_safety_plan_versions
  FOR SELECT TO authenticated
  USING (private.inspect_can_read_food_safety_plan(inspect_organisation_id, establishment_id));
CREATE POLICY inspect_food_safety_plan_versions_insert ON public.inspect_food_safety_plan_versions
  FOR INSERT TO authenticated
  WITH CHECK (status = 'draft' AND approved_by IS NULL AND approved_at IS NULL
    AND private.inspect_can_edit_food_safety_plan(inspect_organisation_id, establishment_id));
CREATE POLICY inspect_food_safety_plan_versions_update ON public.inspect_food_safety_plan_versions
  FOR UPDATE TO authenticated
  USING (status = 'draft' AND private.inspect_can_edit_food_safety_plan(inspect_organisation_id, establishment_id))
  WITH CHECK (status = 'draft' AND private.inspect_can_edit_food_safety_plan(inspect_organisation_id, establishment_id));

DO $policies$
DECLARE _table text;
BEGIN
  FOREACH _table IN ARRAY ARRAY[
    'inspect_processes','inspect_process_steps','inspect_hazards',
    'inspect_control_measures','inspect_control_parameters'
  ] LOOP
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (private.inspect_can_read_food_safety_plan(inspect_organisation_id, establishment_id))',
      _table || '_select', _table
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (private.inspect_can_edit_food_safety_plan(inspect_organisation_id, establishment_id) AND EXISTS (SELECT 1 FROM public.inspect_food_safety_plan_versions v WHERE v.id = %I.plan_version_id AND v.inspect_organisation_id = %I.inspect_organisation_id AND v.establishment_id = %I.establishment_id AND v.plan_id = %I.plan_id AND v.status = ''draft''))',
      _table || '_insert', _table, _table, _table, _table, _table
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (private.inspect_can_edit_food_safety_plan(inspect_organisation_id, establishment_id) AND EXISTS (SELECT 1 FROM public.inspect_food_safety_plan_versions v WHERE v.id = %I.plan_version_id AND v.inspect_organisation_id = %I.inspect_organisation_id AND v.establishment_id = %I.establishment_id AND v.plan_id = %I.plan_id AND v.status = ''draft'')) WITH CHECK (private.inspect_can_edit_food_safety_plan(inspect_organisation_id, establishment_id) AND EXISTS (SELECT 1 FROM public.inspect_food_safety_plan_versions v WHERE v.id = %I.plan_version_id AND v.inspect_organisation_id = %I.inspect_organisation_id AND v.establishment_id = %I.establishment_id AND v.plan_id = %I.plan_id AND v.status = ''draft''))',
      _table || '_update', _table, _table, _table, _table, _table, _table, _table, _table, _table
    );
  END LOOP;
END;
$policies$;

-- No DELETE grants/policies: historical plan versions are retained.

-- FKT Inspect: audit identity and tenant-safe relationships.
-- Extends the existing organisation, client, establishment and template schemas.
-- Execution, assignments, results and state transitions are added in #161.
-- Local/CI only; do not apply remotely without explicit approval.

ALTER TABLE public.inspect_client_establishments
  ADD CONSTRAINT inspect_client_establishments_audit_scope_unique
  UNIQUE (id,client_id,establishment_id,inspect_organisation_id);

CREATE TABLE public.inspect_audits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL
    REFERENCES public.inspect_organisations(id) ON DELETE RESTRICT,
  establishment_id uuid NOT NULL,
  contract_client_id uuid NULL,
  client_establishment_id uuid NULL,
  operator_party_id uuid NULL,
  operator_name_snapshot text NULL,
  operator_tax_identifier_snapshot text NULL,
  operator_identity_pending_reason text NULL,
  template_version_id uuid NOT NULL,
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 2 AND 180),
  scope_description text NULL,
  planned_at timestamptz NULL,
  started_at timestamptz NULL,
  completed_at timestamptz NULL,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN (
      'draft','in_progress','in_review','changes_requested',
      'approved','submitted','closed','cancelled'
    )),
  submitted_at timestamptz NULL,
  closed_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL DEFAULT auth.uid()
    REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,

  CONSTRAINT inspect_audits_id_org_unique
    UNIQUE (id,inspect_organisation_id),
  CONSTRAINT inspect_audits_id_org_template_version_unique
    UNIQUE (id,inspect_organisation_id,template_version_id),

  CONSTRAINT inspect_audits_establishment_org_fk
    FOREIGN KEY (establishment_id,inspect_organisation_id)
    REFERENCES public.inspect_establishments(id,inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_audits_contract_client_org_fk
    FOREIGN KEY (contract_client_id,inspect_organisation_id)
    REFERENCES public.inspect_clients(id,inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_audits_client_establishment_scope_fk
    FOREIGN KEY (
      client_establishment_id,contract_client_id,establishment_id,inspect_organisation_id
    )
    REFERENCES public.inspect_client_establishments(
      id,client_id,establishment_id,inspect_organisation_id
    )
    ON DELETE RESTRICT,
  CONSTRAINT inspect_audits_operator_party_org_fk
    FOREIGN KEY (operator_party_id,inspect_organisation_id)
    REFERENCES public.inspect_parties(id,inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_audits_template_version_org_fk
    FOREIGN KEY (template_version_id,inspect_organisation_id)
    REFERENCES public.inspect_audit_template_versions(id,inspect_organisation_id)
    ON DELETE RESTRICT,

  CONSTRAINT inspect_audits_client_relationship_check CHECK (
    (contract_client_id IS NULL AND client_establishment_id IS NULL)
    OR
    (contract_client_id IS NOT NULL AND client_establishment_id IS NOT NULL)
  ),
  CONSTRAINT inspect_audits_operator_snapshot_check CHECK (
    (
      operator_party_id IS NOT NULL
      AND length(btrim(coalesce(operator_name_snapshot,''))) BETWEEN 2 AND 200
      AND operator_identity_pending_reason IS NULL
    )
    OR
    (
      operator_party_id IS NULL
      AND operator_name_snapshot IS NULL
      AND operator_tax_identifier_snapshot IS NULL
      AND length(btrim(coalesce(operator_identity_pending_reason,''))) BETWEEN 3 AND 1000
    )
  ),
  CONSTRAINT inspect_audits_submitted_timestamp_check CHECK (
    (status IN ('submitted','closed') AND submitted_at IS NOT NULL)
    OR
    (status NOT IN ('submitted','closed') AND submitted_at IS NULL)
  ),
  CONSTRAINT inspect_audits_closed_timestamp_check CHECK (
    (status = 'closed' AND closed_at IS NOT NULL)
    OR
    (status <> 'closed' AND closed_at IS NULL)
  )
);

CREATE INDEX inspect_audits_org_status_planned_idx
  ON public.inspect_audits(inspect_organisation_id,status,planned_at DESC);
CREATE INDEX inspect_audits_establishment_created_idx
  ON public.inspect_audits(establishment_id,created_at DESC);
CREATE INDEX inspect_audits_contract_client_created_idx
  ON public.inspect_audits(contract_client_id,created_at DESC)
  WHERE contract_client_id IS NOT NULL;
CREATE INDEX inspect_audits_template_version_idx
  ON public.inspect_audits(template_version_id,inspect_organisation_id);

CREATE OR REPLACE FUNCTION private.inspect_can_create_audit(
  _organisation_id uuid,
  _establishment_id uuid,
  _template_version_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.inspect_can_manage_audit_templates(_organisation_id)
    AND EXISTS (
      SELECT 1
      FROM public.inspect_establishments e
      WHERE e.id = _establishment_id
        AND e.inspect_organisation_id = _organisation_id
        AND e.status = 'active'
    )
    AND EXISTS (
      SELECT 1
      FROM public.inspect_audit_template_versions v
      JOIN public.inspect_audit_templates t
        ON t.id = v.template_id
       AND t.inspect_organisation_id = v.inspect_organisation_id
      WHERE v.id = _template_version_id
        AND v.inspect_organisation_id = _organisation_id
        AND v.status = 'published'
        AND t.status = 'active'
    );
$function$;

REVOKE ALL ON FUNCTION private.inspect_can_create_audit(uuid,uuid,uuid)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.inspect_can_create_audit(uuid,uuid,uuid)
  TO authenticated;

REVOKE ALL PRIVILEGES ON TABLE public.inspect_audits
  FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.inspect_audits TO authenticated;
GRANT INSERT (
  inspect_organisation_id,establishment_id,contract_client_id,client_establishment_id,
  operator_party_id,operator_identity_pending_reason,
  template_version_id,title,scope_description,planned_at
) ON public.inspect_audits TO authenticated;
GRANT UPDATE (title,scope_description,planned_at)
  ON public.inspect_audits TO authenticated;

ALTER TABLE public.inspect_audits ENABLE ROW LEVEL SECURITY;

CREATE POLICY inspect_audits_select_management_metadata
  ON public.inspect_audits FOR SELECT TO authenticated
  USING (private.inspect_can_manage_audit_templates(inspect_organisation_id));
CREATE POLICY inspect_audits_insert_management
  ON public.inspect_audits FOR INSERT TO authenticated
  WITH CHECK (
    status = 'draft'
    AND private.inspect_can_create_audit(
      inspect_organisation_id,establishment_id,template_version_id
    )
  );
CREATE POLICY inspect_audits_update_draft_metadata
  ON public.inspect_audits FOR UPDATE TO authenticated
  USING (
    status = 'draft'
    AND private.inspect_can_manage_audit_templates(inspect_organisation_id)
  )
  WITH CHECK (
    status = 'draft'
    AND private.inspect_can_manage_audit_templates(inspect_organisation_id)
  );

CREATE OR REPLACE FUNCTION private.inspect_guard_audit_identity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
DECLARE
  _operator_name text;
  _operator_tax_identifier text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NULL THEN
      RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE = '42501';
    END IF;
    IF NEW.status <> 'draft'
      OR NEW.started_at IS NOT NULL
      OR NEW.completed_at IS NOT NULL
      OR NEW.submitted_at IS NOT NULL
      OR NEW.closed_at IS NOT NULL THEN
      RAISE EXCEPTION 'Uma auditoria nova começa em draft'
        USING ERRCODE = 'check_violation';
    END IF;

    IF NEW.operator_party_id IS NOT NULL THEN
      SELECT p.display_name,
             CASE
               WHEN p.tax_identifier IS NULL THEN NULL
               ELSE concat_ws(':',p.tax_country_code,p.tax_identifier)
             END
        INTO _operator_name,_operator_tax_identifier
      FROM public.inspect_parties p
      WHERE p.id = NEW.operator_party_id
        AND p.inspect_organisation_id = NEW.inspect_organisation_id
        AND p.status = 'active';
      IF _operator_name IS NULL THEN
        RAISE EXCEPTION 'Operador inexistente, inactivo ou fora da organização'
          USING ERRCODE = '23503';
      END IF;
      NEW.operator_name_snapshot := _operator_name;
      NEW.operator_tax_identifier_snapshot := _operator_tax_identifier;
      NEW.operator_identity_pending_reason := NULL;
    ELSE
      NEW.operator_name_snapshot := NULL;
      NEW.operator_tax_identifier_snapshot := NULL;
      IF length(btrim(coalesce(NEW.operator_identity_pending_reason,''))) NOT BETWEEN 3 AND 1000 THEN
        RAISE EXCEPTION 'Justifique porque o operador não está identificado'
          USING ERRCODE = '22023';
      END IF;
    END IF;

    NEW.created_by := auth.uid();
    NEW.updated_by := auth.uid();
    RETURN NEW;
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
    OR NEW.inspect_organisation_id IS DISTINCT FROM OLD.inspect_organisation_id
    OR NEW.establishment_id IS DISTINCT FROM OLD.establishment_id
    OR NEW.contract_client_id IS DISTINCT FROM OLD.contract_client_id
    OR NEW.client_establishment_id IS DISTINCT FROM OLD.client_establishment_id
    OR NEW.operator_party_id IS DISTINCT FROM OLD.operator_party_id
    OR NEW.operator_name_snapshot IS DISTINCT FROM OLD.operator_name_snapshot
    OR NEW.operator_tax_identifier_snapshot IS DISTINCT FROM OLD.operator_tax_identifier_snapshot
    OR NEW.operator_identity_pending_reason IS DISTINCT FROM OLD.operator_identity_pending_reason
    OR NEW.template_version_id IS DISTINCT FROM OLD.template_version_id
    OR NEW.status IS DISTINCT FROM OLD.status
    OR NEW.started_at IS DISTINCT FROM OLD.started_at
    OR NEW.completed_at IS DISTINCT FROM OLD.completed_at
    OR NEW.submitted_at IS DISTINCT FROM OLD.submitted_at
    OR NEW.closed_at IS DISTINCT FROM OLD.closed_at
    OR NEW.created_at IS DISTINCT FROM OLD.created_at
    OR NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'A identidade e o estado da auditoria são controlados por operações próprias'
      USING ERRCODE = 'check_violation';
  END IF;

  NEW.updated_at := clock_timestamp();
  NEW.updated_by := auth.uid();
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_guard_audit_identity()
  FROM PUBLIC,anon,authenticated;

CREATE TRIGGER inspect_audits_identity_guard
  BEFORE INSERT OR UPDATE ON public.inspect_audits
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_audit_identity();

COMMENT ON TABLE public.inspect_audits IS
  'Identidade e metadados de auditorias Inspect; execução, atribuições e submissões são extensões próprias.';
COMMENT ON COLUMN public.inspect_audits.contract_client_id IS
  'Cliente contratual opcional; a relação cliente/estabelecimento é validada por FK composta.';
COMMENT ON COLUMN public.inspect_audits.operator_name_snapshot IS
  'Nome do operador alimentar identificado à data da auditoria; preserva o contexto histórico.';
COMMENT ON COLUMN public.inspect_audits.operator_identity_pending_reason IS
  'Justificação obrigatória quando o operador ainda não está identificado.';

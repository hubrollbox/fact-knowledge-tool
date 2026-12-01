-- FKT Inspect: versioned audit templates (schema foundation only).
-- Execution records, evidence, findings, corrective actions and external sharing
-- remain in their dedicated follow-up issues. Do not apply remotely without approval.

CREATE TABLE public.inspect_audit_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL
    REFERENCES public.inspect_organisations(id) ON DELETE RESTRICT,
  code text NOT NULL CHECK (length(btrim(code)) BETWEEN 2 AND 64),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 2 AND 160),
  description text,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL DEFAULT auth.uid()
    REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  CONSTRAINT inspect_audit_templates_id_org_unique
    UNIQUE (id, inspect_organisation_id)
);

CREATE UNIQUE INDEX inspect_audit_templates_org_code_unique
  ON public.inspect_audit_templates (inspect_organisation_id, lower(btrim(code)));
CREATE INDEX inspect_audit_templates_org_status_name_idx
  ON public.inspect_audit_templates (inspect_organisation_id, status, name);

CREATE TABLE public.inspect_audit_template_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL
    REFERENCES public.inspect_organisations(id) ON DELETE RESTRICT,
  template_id uuid NOT NULL,
  version_number integer NOT NULL CHECK (version_number > 0),
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'in_review', 'published', 'retired')),
  change_summary text,
  published_at timestamptz,
  published_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  retired_at timestamptz,
  retired_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  content_hash text CHECK (content_hash IS NULL OR content_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL DEFAULT auth.uid()
    REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  CONSTRAINT inspect_audit_template_versions_id_org_unique
    UNIQUE (id, inspect_organisation_id),
  CONSTRAINT inspect_audit_template_versions_template_number_unique
    UNIQUE (template_id, version_number),
  CONSTRAINT inspect_audit_template_versions_template_org_fk
    FOREIGN KEY (template_id, inspect_organisation_id)
    REFERENCES public.inspect_audit_templates(id, inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_audit_template_versions_publication_check CHECK (
    (status = 'published' AND published_at IS NOT NULL AND published_by IS NOT NULL AND content_hash IS NOT NULL)
    OR
    (status <> 'published' AND published_at IS NULL AND published_by IS NULL AND content_hash IS NULL)
  ),
  CONSTRAINT inspect_audit_template_versions_retirement_check CHECK (
    (status = 'retired' AND retired_at IS NOT NULL AND retired_by IS NOT NULL)
    OR
    (status <> 'retired' AND retired_at IS NULL AND retired_by IS NULL)
  ),
  CONSTRAINT inspect_audit_template_versions_change_summary_check CHECK (
    version_number = 1 OR length(btrim(coalesce(change_summary, ''))) > 0
  )
);

CREATE INDEX inspect_audit_template_versions_template_number_idx
  ON public.inspect_audit_template_versions (template_id, version_number DESC);

CREATE TABLE public.inspect_audit_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL
    REFERENCES public.inspect_organisations(id) ON DELETE RESTRICT,
  template_version_id uuid NOT NULL,
  code text NOT NULL CHECK (length(btrim(code)) BETWEEN 1 AND 64),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 2 AND 160),
  description text,
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL DEFAULT auth.uid()
    REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  CONSTRAINT inspect_audit_sections_id_version_org_unique
    UNIQUE (id, template_version_id, inspect_organisation_id),
  CONSTRAINT inspect_audit_sections_version_code_unique
    UNIQUE (template_version_id, code),
  CONSTRAINT inspect_audit_sections_version_org_fk
    FOREIGN KEY (template_version_id, inspect_organisation_id)
    REFERENCES public.inspect_audit_template_versions(id, inspect_organisation_id)
    ON DELETE RESTRICT
);

CREATE INDEX inspect_audit_sections_version_order_idx
  ON public.inspect_audit_sections (template_version_id, sort_order);

CREATE TABLE public.inspect_audit_criteria (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL
    REFERENCES public.inspect_organisations(id) ON DELETE RESTRICT,
  template_version_id uuid NOT NULL,
  section_id uuid NOT NULL,
  code text NOT NULL CHECK (length(btrim(code)) BETWEEN 1 AND 64),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 2 AND 200),
  guidance text,
  response_type text NOT NULL
    CHECK (response_type IN ('binary', 'text', 'numeric', 'choice', 'measurement')),
  is_mandatory boolean NOT NULL DEFAULT true,
  applicability_rule text,
  reference_source text,
  reference_locator text,
  reference_version text,
  applicability_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL DEFAULT auth.uid()
    REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  CONSTRAINT inspect_audit_criteria_id_version_org_unique
    UNIQUE (id, template_version_id, inspect_organisation_id),
  CONSTRAINT inspect_audit_criteria_version_code_unique
    UNIQUE (template_version_id, code),
  CONSTRAINT inspect_audit_criteria_section_version_org_fk
    FOREIGN KEY (section_id, template_version_id, inspect_organisation_id)
    REFERENCES public.inspect_audit_sections(id, template_version_id, inspect_organisation_id)
    ON DELETE RESTRICT
);

CREATE INDEX inspect_audit_criteria_version_idx
  ON public.inspect_audit_criteria (template_version_id, code);

-- Assign sequential version numbers under a row lock; clients cannot choose
-- the tenant, version number, state or publication metadata.
CREATE OR REPLACE FUNCTION private.inspect_prepare_audit_template_version()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  _org_id uuid;
  _next_version integer;
BEGIN
  SELECT t.inspect_organisation_id
    INTO _org_id
  FROM public.inspect_audit_templates t
  WHERE t.id = NEW.template_id
  FOR UPDATE;

  IF _org_id IS NULL THEN
    RAISE EXCEPTION 'Template de auditoria inexistente ou inacessível'
      USING ERRCODE = '23503';
  END IF;

  NEW.inspect_organisation_id := _org_id;
  SELECT coalesce(max(v.version_number), 0) + 1
    INTO _next_version
  FROM public.inspect_audit_template_versions v
  WHERE v.template_id = NEW.template_id;

  NEW.version_number := _next_version;
  NEW.status := 'draft';
  NEW.published_at := NULL;
  NEW.published_by := NULL;
  NEW.retired_at := NULL;
  NEW.retired_by := NULL;
  NEW.content_hash := NULL;
  NEW.created_by := coalesce(auth.uid(), NEW.created_by);
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION private.inspect_guard_audit_template_child()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  _version_id uuid;
  _version_status text;
BEGIN
  _version_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.template_version_id ELSE NEW.template_version_id END;

  SELECT v.status INTO _version_status
  FROM public.inspect_audit_template_versions v
  WHERE v.id = _version_id
    AND v.inspect_organisation_id = CASE WHEN TG_OP = 'DELETE' THEN OLD.inspect_organisation_id ELSE NEW.inspect_organisation_id END;

  IF _version_status IS DISTINCT FROM 'draft' THEN
    RAISE EXCEPTION 'Só é possível alterar secções e critérios de uma versão em rascunho'
      USING ERRCODE = '55000';
  END IF;

  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  NEW.updated_at := now();
  NEW.updated_by := auth.uid();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION private.inspect_guard_audit_template_version()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
BEGIN
  IF OLD.status IN ('published', 'retired') THEN
    RAISE EXCEPTION 'Versões publicadas ou retiradas são imutáveis'
      USING ERRCODE = '55000';
  END IF;
  NEW.inspect_organisation_id := OLD.inspect_organisation_id;
  NEW.template_id := OLD.template_id;
  NEW.version_number := OLD.version_number;
  NEW.status := OLD.status;
  NEW.published_at := OLD.published_at;
  NEW.published_by := OLD.published_by;
  NEW.retired_at := OLD.retired_at;
  NEW.retired_by := OLD.retired_by;
  NEW.content_hash := OLD.content_hash;
  NEW.updated_at := now();
  NEW.updated_by := auth.uid();
  RETURN NEW;
END;
$function$;

CREATE TRIGGER inspect_audit_templates_updated_at
  BEFORE UPDATE ON public.inspect_audit_templates
  FOR EACH ROW EXECUTE FUNCTION private.inspect_set_actor_fields();

CREATE TRIGGER inspect_audit_template_versions_prepare
  BEFORE INSERT ON public.inspect_audit_template_versions
  FOR EACH ROW EXECUTE FUNCTION private.inspect_prepare_audit_template_version();

CREATE TRIGGER inspect_audit_template_versions_guard
  BEFORE UPDATE ON public.inspect_audit_template_versions
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_audit_template_version();

CREATE TRIGGER inspect_audit_sections_guard
  BEFORE UPDATE OR DELETE ON public.inspect_audit_sections
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_audit_template_child();

CREATE TRIGGER inspect_audit_criteria_guard
  BEFORE UPDATE OR DELETE ON public.inspect_audit_criteria
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_audit_template_child();

ALTER TABLE public.inspect_audit_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_audit_template_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_audit_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_audit_criteria ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE
  public.inspect_audit_templates,
  public.inspect_audit_template_versions,
  public.inspect_audit_sections,
  public.inspect_audit_criteria
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE
  public.inspect_audit_templates,
  public.inspect_audit_template_versions,
  public.inspect_audit_sections,
  public.inspect_audit_criteria
TO authenticated;

GRANT INSERT (inspect_organisation_id, code, name, description)
  ON public.inspect_audit_templates TO authenticated;
GRANT UPDATE (name, description)
  ON public.inspect_audit_templates TO authenticated;

GRANT INSERT (template_id)
  ON public.inspect_audit_template_versions TO authenticated;
GRANT UPDATE (change_summary)
  ON public.inspect_audit_template_versions TO authenticated;

GRANT INSERT (inspect_organisation_id, template_version_id, code, title, description, sort_order)
  ON public.inspect_audit_sections TO authenticated;
GRANT UPDATE (code, title, description, sort_order)
  ON public.inspect_audit_sections TO authenticated;

GRANT INSERT (
  inspect_organisation_id, template_version_id, section_id, code, title, guidance,
  response_type, is_mandatory, applicability_rule, reference_source,
  reference_locator, reference_version, applicability_note
) ON public.inspect_audit_criteria TO authenticated;
GRANT UPDATE (
  code, title, guidance, response_type, is_mandatory, applicability_rule,
  reference_source, reference_locator, reference_version, applicability_note
) ON public.inspect_audit_criteria TO authenticated;

CREATE POLICY inspect_audit_templates_select
  ON public.inspect_audit_templates FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.inspect_organisations io
    WHERE io.id = inspect_organisation_id
      AND private.workspace_can_read(io.workspace_id)
  ));
CREATE POLICY inspect_audit_templates_insert
  ON public.inspect_audit_templates FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.inspect_organisations io
    WHERE io.id = inspect_organisation_id
      AND private.workspace_can_write(io.workspace_id)
  ));
CREATE POLICY inspect_audit_templates_update
  ON public.inspect_audit_templates FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.inspect_organisations io
    WHERE io.id = inspect_organisation_id
      AND private.workspace_can_write(io.workspace_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.inspect_organisations io
    WHERE io.id = inspect_organisation_id
      AND private.workspace_can_write(io.workspace_id)
  ));

CREATE POLICY inspect_audit_template_versions_select
  ON public.inspect_audit_template_versions FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.inspect_organisations io
    WHERE io.id = inspect_organisation_id
      AND private.workspace_can_read(io.workspace_id)
  ));
CREATE POLICY inspect_audit_template_versions_insert
  ON public.inspect_audit_template_versions FOR INSERT TO authenticated
  WITH CHECK (status = 'draft' AND EXISTS (
    SELECT 1 FROM public.inspect_audit_templates t
    JOIN public.inspect_organisations io ON io.id = t.inspect_organisation_id
    WHERE t.id = template_id
      AND private.workspace_can_write(io.workspace_id)
  ));
CREATE POLICY inspect_audit_template_versions_update
  ON public.inspect_audit_template_versions FOR UPDATE TO authenticated
  USING (status = 'draft' AND EXISTS (
    SELECT 1 FROM public.inspect_organisations io
    WHERE io.id = inspect_organisation_id
      AND private.workspace_can_write(io.workspace_id)
  ))
  WITH CHECK (status = 'draft' AND EXISTS (
    SELECT 1 FROM public.inspect_organisations io
    WHERE io.id = inspect_organisation_id
      AND private.workspace_can_write(io.workspace_id)
  ));

CREATE POLICY inspect_audit_sections_select
  ON public.inspect_audit_sections FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.inspect_organisations io
    WHERE io.id = inspect_organisation_id
      AND private.workspace_can_read(io.workspace_id)
  ));
CREATE POLICY inspect_audit_sections_insert
  ON public.inspect_audit_sections FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.inspect_audit_template_versions v
    JOIN public.inspect_organisations io ON io.id = v.inspect_organisation_id
    WHERE v.id = template_version_id
      AND v.inspect_organisation_id = inspect_audit_sections.inspect_organisation_id
      AND v.status = 'draft'
      AND private.workspace_can_write(io.workspace_id)
  ));
CREATE POLICY inspect_audit_sections_update
  ON public.inspect_audit_sections FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.inspect_audit_template_versions v
    JOIN public.inspect_organisations io ON io.id = v.inspect_organisation_id
    WHERE v.id = template_version_id
      AND v.inspect_organisation_id = inspect_audit_sections.inspect_organisation_id
      AND v.status = 'draft'
      AND private.workspace_can_write(io.workspace_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.inspect_audit_template_versions v
    JOIN public.inspect_organisations io ON io.id = v.inspect_organisation_id
    WHERE v.id = template_version_id
      AND v.inspect_organisation_id = inspect_audit_sections.inspect_organisation_id
      AND v.status = 'draft'
      AND private.workspace_can_write(io.workspace_id)
  ));

CREATE POLICY inspect_audit_criteria_select
  ON public.inspect_audit_criteria FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.inspect_organisations io
    WHERE io.id = inspect_organisation_id
      AND private.workspace_can_read(io.workspace_id)
  ));
CREATE POLICY inspect_audit_criteria_insert
  ON public.inspect_audit_criteria FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.inspect_audit_template_versions v
    JOIN public.inspect_organisations io ON io.id = v.inspect_organisation_id
    WHERE v.id = template_version_id
      AND v.inspect_organisation_id = inspect_audit_criteria.inspect_organisation_id
      AND v.status = 'draft'
      AND private.workspace_can_write(io.workspace_id)
  ));
CREATE POLICY inspect_audit_criteria_update
  ON public.inspect_audit_criteria FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.inspect_audit_template_versions v
    JOIN public.inspect_organisations io ON io.id = v.inspect_organisation_id
    WHERE v.id = template_version_id
      AND v.inspect_organisation_id = inspect_audit_criteria.inspect_organisation_id
      AND v.status = 'draft'
      AND private.workspace_can_write(io.workspace_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.inspect_audit_template_versions v
    JOIN public.inspect_organisations io ON io.id = v.inspect_organisation_id
    WHERE v.id = template_version_id
      AND v.inspect_organisation_id = inspect_audit_criteria.inspect_organisation_id
      AND v.status = 'draft'
      AND private.workspace_can_write(io.workspace_id)
  ));

REVOKE ALL ON FUNCTION private.inspect_prepare_audit_template_version() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.inspect_guard_audit_template_child() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.inspect_guard_audit_template_version() FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE public.inspect_audit_templates IS
  'Modelos reutilizáveis de auditoria Inspect; não representa auditorias executadas.';
COMMENT ON TABLE public.inspect_audit_template_versions IS
  'Versões imutáveis após publicação de um modelo de auditoria Inspect.';
COMMENT ON TABLE public.inspect_audit_sections IS
  'Secções pertencentes a uma versão concreta de modelo de auditoria.';
COMMENT ON TABLE public.inspect_audit_criteria IS
  'Critérios pertencentes a uma secção e versão concretas; referências não significam validação jurídica.';

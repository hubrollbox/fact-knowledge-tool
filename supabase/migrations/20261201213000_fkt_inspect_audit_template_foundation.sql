-- FKT Inspect — first phase: organisation-scoped audit templates and immutable versions.
-- Local/CI only. Do not apply to the remote project without explicit approval.
-- Template management is Core owner/admin at organisation scope; operational audit
-- execution remains governed by establishment memberships and audit assignments.

CREATE TABLE public.inspect_audit_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL
    REFERENCES public.inspect_organisations(id) ON DELETE RESTRICT,
  code text NOT NULL CHECK (length(btrim(code)) BETWEEN 1 AND 60),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 2 AND 160),
  description text NULL,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL DEFAULT auth.uid()
    REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  CONSTRAINT inspect_audit_templates_id_org_unique
    UNIQUE (id, inspect_organisation_id)
);

CREATE UNIQUE INDEX inspect_audit_templates_org_code_unique
  ON public.inspect_audit_templates (inspect_organisation_id, lower(btrim(code)));
CREATE INDEX inspect_audit_templates_org_status_idx
  ON public.inspect_audit_templates (inspect_organisation_id, status, name);

CREATE TABLE public.inspect_audit_template_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  template_id uuid NOT NULL,
  version_number integer NOT NULL CHECK (version_number > 0),
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'in_review', 'published', 'retired')),
  change_summary text NULL,
  published_at timestamptz NULL,
  published_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  retired_at timestamptz NULL,
  retired_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  content_hash text NULL CHECK (content_hash IS NULL OR content_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL DEFAULT auth.uid()
    REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  CONSTRAINT inspect_audit_template_versions_template_org_fk
    FOREIGN KEY (template_id, inspect_organisation_id)
    REFERENCES public.inspect_audit_templates(id, inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_audit_template_versions_id_org_unique
    UNIQUE (id, inspect_organisation_id),
  CONSTRAINT inspect_audit_template_versions_id_org_template_unique
    UNIQUE (id, inspect_organisation_id, template_id),
  CONSTRAINT inspect_audit_template_versions_number_unique
    UNIQUE (template_id, version_number),
  CONSTRAINT inspect_audit_template_versions_publication_check
    CHECK (
      (status IN ('published', 'retired')
        AND published_at IS NOT NULL AND published_by IS NOT NULL
        AND content_hash IS NOT NULL)
      OR
      (status IN ('draft', 'in_review')
        AND published_at IS NULL AND published_by IS NULL
        AND content_hash IS NULL)
    ),
  CONSTRAINT inspect_audit_template_versions_retirement_check
    CHECK (
      (status = 'retired' AND retired_at IS NOT NULL AND retired_by IS NOT NULL)
      OR
      (status <> 'retired' AND retired_at IS NULL AND retired_by IS NULL)
    )
);

CREATE INDEX inspect_audit_template_versions_template_idx
  ON public.inspect_audit_template_versions (template_id, version_number DESC);
CREATE INDEX inspect_audit_template_versions_org_status_idx
  ON public.inspect_audit_template_versions (inspect_organisation_id, status, created_at DESC);

CREATE TABLE public.inspect_audit_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  template_version_id uuid NOT NULL,
  code text NOT NULL CHECK (length(btrim(code)) BETWEEN 1 AND 60),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 2 AND 160),
  description text NULL,
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL DEFAULT auth.uid()
    REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  CONSTRAINT inspect_audit_sections_version_org_fk
    FOREIGN KEY (template_version_id, inspect_organisation_id)
    REFERENCES public.inspect_audit_template_versions(id, inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_audit_sections_id_version_org_unique
    UNIQUE (id, template_version_id, inspect_organisation_id),
  CONSTRAINT inspect_audit_sections_version_code_unique
    UNIQUE (template_version_id, code)
);

CREATE INDEX inspect_audit_sections_version_order_idx
  ON public.inspect_audit_sections (template_version_id, sort_order, code);

CREATE TABLE public.inspect_audit_criteria (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  template_version_id uuid NOT NULL,
  section_id uuid NOT NULL,
  code text NOT NULL CHECK (length(btrim(code)) BETWEEN 1 AND 60),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 2 AND 200),
  guidance text NULL,
  response_type text NOT NULL
    CHECK (response_type IN ('binary', 'text', 'numeric', 'choice', 'measurement')),
  is_mandatory boolean NOT NULL DEFAULT true,
  applicability_rule text NULL,
  reference_source text NULL,
  reference_locator text NULL,
  reference_version text NULL,
  applicability_note text NULL,
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL DEFAULT auth.uid()
    REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  CONSTRAINT inspect_audit_criteria_version_org_fk
    FOREIGN KEY (template_version_id, inspect_organisation_id)
    REFERENCES public.inspect_audit_template_versions(id, inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_audit_criteria_section_version_org_fk
    FOREIGN KEY (section_id, template_version_id, inspect_organisation_id)
    REFERENCES public.inspect_audit_sections(id, template_version_id, inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_audit_criteria_id_version_org_unique
    UNIQUE (id, template_version_id, inspect_organisation_id),
  CONSTRAINT inspect_audit_criteria_version_code_unique
    UNIQUE (template_version_id, code)
);

CREATE INDEX inspect_audit_criteria_version_order_idx
  ON public.inspect_audit_criteria (template_version_id, sort_order, code);
CREATE INDEX inspect_audit_criteria_section_idx
  ON public.inspect_audit_criteria (section_id, template_version_id, inspect_organisation_id);

CREATE TABLE public.inspect_audit_template_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  template_id uuid NOT NULL,
  template_version_id uuid NOT NULL,
  event_type text NOT NULL
    CHECK (event_type IN ('created', 'submitted_for_review', 'returned_to_draft', 'published', 'retired')),
  from_status text NULL,
  to_status text NOT NULL,
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  note text NULL,
  content_hash text NULL CHECK (content_hash IS NULL OR content_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT inspect_audit_template_events_template_org_fk
    FOREIGN KEY (template_id, inspect_organisation_id)
    REFERENCES public.inspect_audit_templates(id, inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_audit_template_events_version_fk
    FOREIGN KEY (template_version_id, inspect_organisation_id, template_id)
    REFERENCES public.inspect_audit_template_versions(id, inspect_organisation_id, template_id)
    ON DELETE RESTRICT
);

CREATE INDEX inspect_audit_template_events_history_idx
  ON public.inspect_audit_template_events (template_version_id, created_at DESC);

-- Organisation-level template access deliberately does not require an
-- establishment membership. The Core workspace role is the organisation role.
CREATE OR REPLACE FUNCTION private.inspect_can_read_audit_templates(_organisation_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.inspect_organisations io
      JOIN public.workspaces w ON w.id = io.workspace_id
      WHERE io.id = _organisation_id
        AND w.modulo = 'inspect'
        AND private.workspace_can_read(w.id)
    );
$function$;

CREATE OR REPLACE FUNCTION private.inspect_can_manage_audit_templates(_organisation_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.inspect_organisations io
      JOIN public.workspaces w ON w.id = io.workspace_id
      WHERE io.id = _organisation_id
        AND io.status = 'active'
        AND w.modulo = 'inspect'
        AND private.workspace_role_for_current_user(w.id) IN ('owner', 'admin')
    );
$function$;

CREATE OR REPLACE FUNCTION private.inspect_can_edit_audit_template_version(
  _organisation_id uuid,
  _version_id uuid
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
      FROM public.inspect_audit_template_versions v
      WHERE v.id = _version_id
        AND v.inspect_organisation_id = _organisation_id
        AND v.status = 'draft'
    );
$function$;

REVOKE ALL ON FUNCTION private.inspect_can_read_audit_templates(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.inspect_can_manage_audit_templates(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.inspect_can_edit_audit_template_version(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.inspect_can_read_audit_templates(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_can_manage_audit_templates(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_can_edit_audit_template_version(uuid, uuid) TO authenticated;

-- Every table starts from explicit deny for API-facing roles.
REVOKE ALL PRIVILEGES ON TABLE
  public.inspect_audit_templates,
  public.inspect_audit_template_versions,
  public.inspect_audit_sections,
  public.inspect_audit_criteria,
  public.inspect_audit_template_events
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE
  public.inspect_audit_templates,
  public.inspect_audit_template_versions,
  public.inspect_audit_sections,
  public.inspect_audit_criteria,
  public.inspect_audit_template_events
TO authenticated;

GRANT INSERT (inspect_organisation_id, code, name, description)
  ON public.inspect_audit_templates TO authenticated;
GRANT UPDATE (code, name, description, status)
  ON public.inspect_audit_templates TO authenticated;

GRANT INSERT (inspect_organisation_id, template_version_id, code, title, description, sort_order)
  ON public.inspect_audit_sections TO authenticated;
GRANT UPDATE (code, title, description, sort_order)
  ON public.inspect_audit_sections TO authenticated;

GRANT INSERT (
  inspect_organisation_id, template_version_id, section_id, code, title, guidance,
  response_type, is_mandatory, applicability_rule, reference_source, reference_locator,
  reference_version, applicability_note, sort_order
) ON public.inspect_audit_criteria TO authenticated;
GRANT UPDATE (
  section_id, code, title, guidance, response_type, is_mandatory, applicability_rule,
  reference_source, reference_locator, reference_version, applicability_note, sort_order
) ON public.inspect_audit_criteria TO authenticated;

ALTER TABLE public.inspect_audit_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_audit_template_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_audit_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_audit_criteria ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_audit_template_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY inspect_audit_templates_select
  ON public.inspect_audit_templates FOR SELECT TO authenticated
  USING (private.inspect_can_read_audit_templates(inspect_organisation_id));
CREATE POLICY inspect_audit_templates_insert
  ON public.inspect_audit_templates FOR INSERT TO authenticated
  WITH CHECK (private.inspect_can_manage_audit_templates(inspect_organisation_id));
CREATE POLICY inspect_audit_templates_update
  ON public.inspect_audit_templates FOR UPDATE TO authenticated
  USING (private.inspect_can_manage_audit_templates(inspect_organisation_id))
  WITH CHECK (private.inspect_can_manage_audit_templates(inspect_organisation_id));

CREATE POLICY inspect_audit_template_versions_select
  ON public.inspect_audit_template_versions FOR SELECT TO authenticated
  USING (private.inspect_can_read_audit_templates(inspect_organisation_id));
CREATE POLICY inspect_audit_sections_select
  ON public.inspect_audit_sections FOR SELECT TO authenticated
  USING (private.inspect_can_read_audit_templates(inspect_organisation_id));
CREATE POLICY inspect_audit_sections_insert
  ON public.inspect_audit_sections FOR INSERT TO authenticated
  WITH CHECK (private.inspect_can_edit_audit_template_version(inspect_organisation_id, template_version_id));
CREATE POLICY inspect_audit_sections_update
  ON public.inspect_audit_sections FOR UPDATE TO authenticated
  USING (private.inspect_can_edit_audit_template_version(inspect_organisation_id, template_version_id))
  WITH CHECK (private.inspect_can_edit_audit_template_version(inspect_organisation_id, template_version_id));

CREATE POLICY inspect_audit_criteria_select
  ON public.inspect_audit_criteria FOR SELECT TO authenticated
  USING (private.inspect_can_read_audit_templates(inspect_organisation_id));
CREATE POLICY inspect_audit_criteria_insert
  ON public.inspect_audit_criteria FOR INSERT TO authenticated
  WITH CHECK (private.inspect_can_edit_audit_template_version(inspect_organisation_id, template_version_id));
CREATE POLICY inspect_audit_criteria_update
  ON public.inspect_audit_criteria FOR UPDATE TO authenticated
  USING (private.inspect_can_edit_audit_template_version(inspect_organisation_id, template_version_id))
  WITH CHECK (private.inspect_can_edit_audit_template_version(inspect_organisation_id, template_version_id));

CREATE POLICY inspect_audit_template_events_select
  ON public.inspect_audit_template_events FOR SELECT TO authenticated
  USING (private.inspect_can_read_audit_templates(inspect_organisation_id));

CREATE OR REPLACE FUNCTION private.inspect_guard_audit_template_version()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
DECLARE
  _transition text := current_setting('fkt.inspect_template_transition', true);
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'draft'
      OR NEW.published_at IS NOT NULL OR NEW.published_by IS NOT NULL
      OR NEW.retired_at IS NOT NULL OR NEW.retired_by IS NOT NULL
      OR NEW.content_hash IS NOT NULL THEN
      RAISE EXCEPTION 'As versões são criadas em rascunho'
        USING ERRCODE = 'check_violation';
    END IF;
    NEW.created_by := auth.uid();
    RETURN NEW;
  END IF;

  IF NEW.template_id IS DISTINCT FROM OLD.template_id
    OR NEW.inspect_organisation_id IS DISTINCT FROM OLD.inspect_organisation_id
    OR NEW.version_number IS DISTINCT FROM OLD.version_number
    OR NEW.created_by IS DISTINCT FROM OLD.created_by
    OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'A identidade da versão é imutável'
      USING ERRCODE = 'check_violation';
  END IF;

  IF OLD.status = 'draft' AND NEW.status = 'draft' THEN
    IF NEW.published_at IS DISTINCT FROM OLD.published_at
      OR NEW.published_by IS DISTINCT FROM OLD.published_by
      OR NEW.retired_at IS DISTINCT FROM OLD.retired_at
      OR NEW.retired_by IS DISTINCT FROM OLD.retired_by
      OR NEW.content_hash IS DISTINCT FROM OLD.content_hash THEN
      RAISE EXCEPTION 'Os metadados de publicação são geridos pelo servidor'
        USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;

  IF current_user <> 'postgres' THEN
    RAISE EXCEPTION 'A transição exige uma operação de servidor autorizada'
      USING ERRCODE = '42501';
  END IF;

  IF OLD.status = 'draft' AND NEW.status = 'in_review'
    AND _transition = 'submit'
    AND NEW.published_at IS NULL AND NEW.published_by IS NULL
    AND NEW.retired_at IS NULL AND NEW.retired_by IS NULL
    AND NEW.content_hash IS NULL THEN
    RETURN NEW;
  END IF;

  IF OLD.status = 'in_review' AND NEW.status = 'draft'
    AND _transition = 'return'
    AND NEW.published_at IS NULL AND NEW.published_by IS NULL
    AND NEW.retired_at IS NULL AND NEW.retired_by IS NULL
    AND NEW.content_hash IS NULL THEN
    RETURN NEW;
  END IF;

  IF OLD.status = 'in_review' AND NEW.status = 'published'
    AND _transition = 'publish'
    AND NEW.published_by = auth.uid()
    AND NEW.published_at IS NOT NULL
    AND NEW.content_hash IS NOT NULL
    AND NEW.retired_at IS NULL AND NEW.retired_by IS NULL THEN
    RETURN NEW;
  END IF;

  IF OLD.status = 'published' AND NEW.status = 'retired'
    AND _transition = 'retire'
    AND NEW.published_by IS NOT DISTINCT FROM OLD.published_by
    AND NEW.published_at IS NOT DISTINCT FROM OLD.published_at
    AND NEW.content_hash IS NOT DISTINCT FROM OLD.content_hash
    AND NEW.retired_by = auth.uid()
    AND NEW.retired_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Transição de versão inválida ou não autorizada'
    USING ERRCODE = 'check_violation';
END;
$function$;

CREATE OR REPLACE FUNCTION private.inspect_guard_audit_template_children()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
DECLARE
  _version_status text;
  _version_id uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Secções e critérios não podem ser eliminados directamente'
      USING ERRCODE = '42501';
  END IF;

  IF TG_OP = 'UPDATE' AND (
    NEW.id IS DISTINCT FROM OLD.id
    OR NEW.inspect_organisation_id IS DISTINCT FROM OLD.inspect_organisation_id
    OR NEW.template_version_id IS DISTINCT FROM OLD.template_version_id
    OR NEW.created_at IS DISTINCT FROM OLD.created_at
    OR NEW.created_by IS DISTINCT FROM OLD.created_by
  ) THEN
    RAISE EXCEPTION 'A identidade e a versão-pai do conteúdo são imutáveis'
      USING ERRCODE = 'check_violation';
  END IF;

  _version_id := NEW.template_version_id;
  SELECT v.status INTO _version_status
  FROM public.inspect_audit_template_versions v
  WHERE v.id = _version_id
    AND v.inspect_organisation_id = NEW.inspect_organisation_id;

  IF _version_status IS DISTINCT FROM 'draft' THEN
    RAISE EXCEPTION 'Só é possível alterar secções e critérios de uma versão em rascunho'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION private.inspect_guard_audit_template_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'O histórico de modelos de auditoria é imutável'
    USING ERRCODE = 'check_violation';
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_guard_audit_template_version() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.inspect_guard_audit_template_children() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.inspect_guard_audit_template_event() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER inspect_audit_template_versions_00_guard
  BEFORE INSERT OR UPDATE ON public.inspect_audit_template_versions
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_audit_template_version();
CREATE TRIGGER inspect_audit_template_versions_actor_fields
  BEFORE INSERT OR UPDATE ON public.inspect_audit_template_versions
  FOR EACH ROW EXECUTE FUNCTION private.inspect_set_actor_fields();

CREATE TRIGGER inspect_audit_sections_00_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.inspect_audit_sections
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_audit_template_children();
CREATE TRIGGER inspect_audit_sections_actor_fields
  BEFORE INSERT OR UPDATE ON public.inspect_audit_sections
  FOR EACH ROW EXECUTE FUNCTION private.inspect_set_actor_fields();
CREATE TRIGGER inspect_audit_criteria_00_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.inspect_audit_criteria
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_audit_template_children();
CREATE TRIGGER inspect_audit_criteria_actor_fields
  BEFORE INSERT OR UPDATE ON public.inspect_audit_criteria
  FOR EACH ROW EXECUTE FUNCTION private.inspect_set_actor_fields();

CREATE TRIGGER inspect_audit_template_events_immutable
  BEFORE UPDATE OR DELETE ON public.inspect_audit_template_events
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_audit_template_event();

CREATE OR REPLACE FUNCTION private.inspect_create_audit_template_version(
  _template_id uuid,
  _change_summary text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _template public.inspect_audit_templates%ROWTYPE;
  _next_version integer;
  _version_id uuid;
BEGIN
  IF _actor IS NULL THEN
    RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO _template
  FROM public.inspect_audit_templates t
  WHERE t.id = _template_id
  FOR UPDATE;

  IF NOT FOUND OR NOT private.inspect_can_manage_audit_templates(_template.inspect_organisation_id)
    OR _template.status <> 'active' THEN
    RAISE EXCEPTION 'Sem permissão para criar versão neste modelo' USING ERRCODE = '42501';
  END IF;

  SELECT coalesce(max(v.version_number), 0) + 1
    INTO _next_version
  FROM public.inspect_audit_template_versions v
  WHERE v.template_id = _template_id;

  IF _next_version > 1 AND length(btrim(coalesce(_change_summary, ''))) = 0 THEN
    RAISE EXCEPTION 'Indique o motivo da nova versão' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.inspect_audit_template_versions (
    inspect_organisation_id, template_id, version_number, status, change_summary
  ) VALUES (
    _template.inspect_organisation_id, _template.id, _next_version, 'draft',
    nullif(btrim(coalesce(_change_summary, '')), '')
  ) RETURNING id INTO _version_id;

  INSERT INTO public.inspect_audit_template_events (
    inspect_organisation_id, template_id, template_version_id,
    event_type, from_status, to_status, actor_id, note
  ) VALUES (
    _template.inspect_organisation_id, _template.id, _version_id,
    'created', NULL, 'draft', _actor, 'Versão criada'
  );

  RETURN _version_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.inspect_submit_audit_template_version(_version_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _version public.inspect_audit_template_versions%ROWTYPE;
BEGIN
  IF _actor IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE = '42501'; END IF;

  SELECT * INTO _version
  FROM public.inspect_audit_template_versions v
  WHERE v.id = _version_id
  FOR UPDATE;

  IF NOT FOUND OR NOT private.inspect_can_manage_audit_templates(_version.inspect_organisation_id) THEN
    RAISE EXCEPTION 'Sem permissão para submeter este modelo' USING ERRCODE = '42501';
  END IF;
  IF _version.status <> 'draft' THEN
    RAISE EXCEPTION 'Só é possível submeter uma versão em rascunho' USING ERRCODE = 'check_violation';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.inspect_audit_templates t
    WHERE t.id = _version.template_id
      AND t.inspect_organisation_id = _version.inspect_organisation_id
      AND t.status = 'active'
  ) THEN
    RAISE EXCEPTION 'O modelo está arquivado e não pode ser submetido' USING ERRCODE = 'check_violation';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.inspect_audit_sections s WHERE s.template_version_id = _version_id) THEN
    RAISE EXCEPTION 'A versão tem de conter pelo menos uma secção' USING ERRCODE = 'check_violation';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.inspect_audit_criteria c WHERE c.template_version_id = _version_id) THEN
    RAISE EXCEPTION 'A versão tem de conter pelo menos um critério' USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.inspect_audit_sections s
    WHERE s.template_version_id = _version_id
      AND NOT EXISTS (
        SELECT 1 FROM public.inspect_audit_criteria c
        WHERE c.template_version_id = s.template_version_id AND c.section_id = s.id
      )
  ) THEN
    RAISE EXCEPTION 'Cada secção tem de conter pelo menos um critério' USING ERRCODE = 'check_violation';
  END IF;

  PERFORM pg_catalog.set_config('fkt.inspect_template_transition', 'submit', true);
  UPDATE public.inspect_audit_template_versions
  SET status = 'in_review'
  WHERE id = _version_id;

  INSERT INTO public.inspect_audit_template_events (
    inspect_organisation_id, template_id, template_version_id,
    event_type, from_status, to_status, actor_id, note
  ) VALUES (
    _version.inspect_organisation_id, _version.template_id, _version.id,
    'submitted_for_review', 'draft', 'in_review', _actor, 'Versão submetida para revisão'
  );

  RETURN _version_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.inspect_return_audit_template_version(
  _version_id uuid,
  _reason text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _version public.inspect_audit_template_versions%ROWTYPE;
BEGIN
  IF _actor IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE = '42501'; END IF;
  IF length(btrim(coalesce(_reason, ''))) NOT BETWEEN 3 AND 1000 THEN
    RAISE EXCEPTION 'Indique um motivo de devolução (3 a 1000 caracteres)' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO _version
  FROM public.inspect_audit_template_versions v
  WHERE v.id = _version_id
  FOR UPDATE;

  IF NOT FOUND OR NOT private.inspect_can_manage_audit_templates(_version.inspect_organisation_id) THEN
    RAISE EXCEPTION 'Sem permissão para devolver esta versão' USING ERRCODE = '42501';
  END IF;
  IF _version.status <> 'in_review' THEN
    RAISE EXCEPTION 'Só é possível devolver uma versão em revisão' USING ERRCODE = 'check_violation';
  END IF;

  PERFORM pg_catalog.set_config('fkt.inspect_template_transition', 'return', true);
  UPDATE public.inspect_audit_template_versions
  SET status = 'draft'
  WHERE id = _version_id;

  INSERT INTO public.inspect_audit_template_events (
    inspect_organisation_id, template_id, template_version_id,
    event_type, from_status, to_status, actor_id, note
  ) VALUES (
    _version.inspect_organisation_id, _version.template_id, _version.id,
    'returned_to_draft', 'in_review', 'draft', _actor, btrim(_reason)
  );

  RETURN _version_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.inspect_publish_audit_template_version(_version_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _version public.inspect_audit_template_versions%ROWTYPE;
  _snapshot jsonb;
  _hash text;
BEGIN
  IF _actor IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE = '42501'; END IF;

  SELECT * INTO _version
  FROM public.inspect_audit_template_versions v
  WHERE v.id = _version_id
  FOR UPDATE;

  IF NOT FOUND OR NOT private.inspect_can_manage_audit_templates(_version.inspect_organisation_id) THEN
    RAISE EXCEPTION 'Sem permissão para publicar esta versão' USING ERRCODE = '42501';
  END IF;
  IF _version.status <> 'in_review' THEN
    RAISE EXCEPTION 'Só é possível publicar uma versão em revisão' USING ERRCODE = 'check_violation';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.inspect_audit_templates t
    WHERE t.id = _version.template_id
      AND t.inspect_organisation_id = _version.inspect_organisation_id
      AND t.status = 'active'
  ) THEN
    RAISE EXCEPTION 'O modelo está arquivado e não pode ser publicado' USING ERRCODE = 'check_violation';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.inspect_audit_sections s WHERE s.template_version_id = _version_id)
    OR NOT EXISTS (SELECT 1 FROM public.inspect_audit_criteria c WHERE c.template_version_id = _version_id) THEN
    RAISE EXCEPTION 'A versão tem de conter secções e critérios' USING ERRCODE = 'check_violation';
  END IF;

  _snapshot := pg_catalog.jsonb_build_object(
    'schema_version', 1,
    'template_id', _version.template_id,
    'version_id', _version.id,
    'version_number', _version.version_number,
    'sections', coalesce((
      SELECT pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object(
          'id', s.id, 'code', s.code, 'title', s.title,
          'description', s.description, 'sort_order', s.sort_order,
          'criteria', coalesce((
            SELECT pg_catalog.jsonb_agg(
              pg_catalog.jsonb_build_object(
                'id', c.id, 'code', c.code, 'title', c.title, 'guidance', c.guidance,
                'response_type', c.response_type, 'is_mandatory', c.is_mandatory,
                'applicability_rule', c.applicability_rule,
                'reference_source', c.reference_source, 'reference_locator', c.reference_locator,
                'reference_version', c.reference_version, 'applicability_note', c.applicability_note,
                'sort_order', c.sort_order
              ) ORDER BY c.sort_order, c.code
            )
            FROM public.inspect_audit_criteria c
            WHERE c.section_id = s.id AND c.template_version_id = _version_id
          ), '[]'::jsonb)
        ) ORDER BY s.sort_order, s.code
      )
      FROM public.inspect_audit_sections s
      WHERE s.template_version_id = _version_id
    ), '[]'::jsonb)
  );

  _hash := pg_catalog.encode(
    extensions.digest(pg_catalog.convert_to(_snapshot::text, 'UTF8'), 'sha256'),
    'hex'
  );

  PERFORM pg_catalog.set_config('fkt.inspect_template_transition', 'publish', true);
  UPDATE public.inspect_audit_template_versions
  SET status = 'published',
      published_at = pg_catalog.clock_timestamp(),
      published_by = _actor,
      content_hash = _hash
  WHERE id = _version_id;

  INSERT INTO public.inspect_audit_template_events (
    inspect_organisation_id, template_id, template_version_id,
    event_type, from_status, to_status, actor_id, note, content_hash
  ) VALUES (
    _version.inspect_organisation_id, _version.template_id, _version.id,
    'published', 'in_review', 'published', _actor, 'Versão publicada', _hash
  );

  RETURN _version_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.inspect_retire_audit_template_version(_version_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _version public.inspect_audit_template_versions%ROWTYPE;
BEGIN
  IF _actor IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE = '42501'; END IF;

  SELECT * INTO _version
  FROM public.inspect_audit_template_versions v
  WHERE v.id = _version_id
  FOR UPDATE;

  IF NOT FOUND OR NOT private.inspect_can_manage_audit_templates(_version.inspect_organisation_id) THEN
    RAISE EXCEPTION 'Sem permissão para retirar esta versão' USING ERRCODE = '42501';
  END IF;
  IF _version.status <> 'published' THEN
    RAISE EXCEPTION 'Só é possível retirar uma versão publicada' USING ERRCODE = 'check_violation';
  END IF;

  PERFORM pg_catalog.set_config('fkt.inspect_template_transition', 'retire', true);
  UPDATE public.inspect_audit_template_versions
  SET status = 'retired',
      retired_at = pg_catalog.clock_timestamp(),
      retired_by = _actor
  WHERE id = _version_id;

  INSERT INTO public.inspect_audit_template_events (
    inspect_organisation_id, template_id, template_version_id,
    event_type, from_status, to_status, actor_id, note, content_hash
  ) VALUES (
    _version.inspect_organisation_id, _version.template_id, _version.id,
    'retired', 'published', 'retired', _actor, 'Versão retirada', _version.content_hash
  );

  RETURN _version_id;
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_create_audit_template_version(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.inspect_submit_audit_template_version(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.inspect_return_audit_template_version(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.inspect_publish_audit_template_version(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.inspect_retire_audit_template_version(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.inspect_create_audit_template_version(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_submit_audit_template_version(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_return_audit_template_version(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_publish_audit_template_version(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_retire_audit_template_version(uuid) TO authenticated;

-- Public invoker wrappers are the only RPC entry points.
CREATE OR REPLACE FUNCTION public.inspect_create_audit_template_version(
  _template_id uuid, _change_summary text DEFAULT NULL
) RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.inspect_create_audit_template_version(_template_id, _change_summary);
$function$;
CREATE OR REPLACE FUNCTION public.inspect_submit_audit_template_version(_version_id uuid)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $function$ SELECT private.inspect_submit_audit_template_version(_version_id); $function$;
CREATE OR REPLACE FUNCTION public.inspect_return_audit_template_version(_version_id uuid, _reason text)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $function$ SELECT private.inspect_return_audit_template_version(_version_id, _reason); $function$;
CREATE OR REPLACE FUNCTION public.inspect_publish_audit_template_version(_version_id uuid)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $function$ SELECT private.inspect_publish_audit_template_version(_version_id); $function$;
CREATE OR REPLACE FUNCTION public.inspect_retire_audit_template_version(_version_id uuid)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $function$ SELECT private.inspect_retire_audit_template_version(_version_id); $function$;

REVOKE ALL ON FUNCTION public.inspect_create_audit_template_version(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.inspect_submit_audit_template_version(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.inspect_return_audit_template_version(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.inspect_publish_audit_template_version(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.inspect_retire_audit_template_version(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.inspect_create_audit_template_version(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.inspect_submit_audit_template_version(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.inspect_return_audit_template_version(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.inspect_publish_audit_template_version(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.inspect_retire_audit_template_version(uuid) TO authenticated;

COMMENT ON TABLE public.inspect_audit_templates IS
  'Modelos reutilizáveis de auditoria, scoped à organização Inspect.';
COMMENT ON TABLE public.inspect_audit_template_versions IS
  'Versões imutáveis após publicação; apenas drafts podem ser editados.';
COMMENT ON TABLE public.inspect_audit_template_events IS
  'Histórico append-only das transições editoriais dos modelos de auditoria.';

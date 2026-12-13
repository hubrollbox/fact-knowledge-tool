BEGIN;

-- Shared workspace-owned entities: people, companies and other organisations.
CREATE TABLE public.core_entities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  entity_type text NOT NULL DEFAULT 'organization'
    CHECK (entity_type IN ('person', 'organization')),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 180),
  email text,
  phone text,
  tax_id text,
  address text,
  notes text,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT core_entities_id_workspace_unique UNIQUE (id, workspace_id)
);

CREATE INDEX core_entities_workspace_name_idx
  ON public.core_entities (workspace_id, lower(name));
CREATE INDEX core_entities_workspace_type_idx
  ON public.core_entities (workspace_id, entity_type);

-- Projects are Core work containers. Domain-specific records remain module-owned.
CREATE TABLE public.core_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 180),
  description text,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('planned', 'active', 'on_hold', 'completed', 'archived')),
  start_date date,
  due_date date,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT core_projects_id_workspace_unique UNIQUE (id, workspace_id),
  CONSTRAINT core_projects_dates_check
    CHECK (start_date IS NULL OR due_date IS NULL OR due_date >= start_date)
);

CREATE INDEX core_projects_workspace_status_due_idx
  ON public.core_projects (workspace_id, status, due_date);
CREATE INDEX core_projects_workspace_name_idx
  ON public.core_projects (workspace_id, lower(name));

-- A project may relate to several entities; an entity may participate in
-- several projects. Composite FKs enforce that both belong to the same workspace.
CREATE TABLE public.core_project_entities (
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id uuid NOT NULL,
  entity_id uuid NOT NULL,
  relationship text,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (project_id, entity_id),
  CONSTRAINT core_project_entities_project_workspace_fk
    FOREIGN KEY (project_id, workspace_id)
    REFERENCES public.core_projects(id, workspace_id) ON DELETE CASCADE,
  CONSTRAINT core_project_entities_entity_workspace_fk
    FOREIGN KEY (entity_id, workspace_id)
    REFERENCES public.core_entities(id, workspace_id) ON DELETE CASCADE
);

CREATE INDEX core_project_entities_workspace_entity_idx
  ON public.core_project_entities (workspace_id, entity_id);

CREATE OR REPLACE FUNCTION private.set_core_workspace_record_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  NEW.updated_at := clock_timestamp();
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.set_core_workspace_record_updated_at() FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER core_entities_set_updated_at
BEFORE UPDATE ON public.core_entities
FOR EACH ROW EXECUTE FUNCTION private.set_core_workspace_record_updated_at();
CREATE TRIGGER core_projects_set_updated_at
BEFORE UPDATE ON public.core_projects
FOR EACH ROW EXECUTE FUNCTION private.set_core_workspace_record_updated_at();

ALTER TABLE public.core_entities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.core_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.core_project_entities ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE public.core_entities, public.core_projects, public.core_project_entities
  FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.core_entities, public.core_projects, public.core_project_entities TO authenticated;
GRANT INSERT (workspace_id, entity_type, name, email, phone, tax_id, address, notes, created_by)
  ON public.core_entities TO authenticated;
GRANT UPDATE (entity_type, name, email, phone, tax_id, address, notes)
  ON public.core_entities TO authenticated;
GRANT DELETE ON public.core_entities TO authenticated;

GRANT INSERT (workspace_id, name, description, status, start_date, due_date, created_by)
  ON public.core_projects TO authenticated;
GRANT UPDATE (name, description, status, start_date, due_date)
  ON public.core_projects TO authenticated;
GRANT DELETE ON public.core_projects TO authenticated;

GRANT INSERT (workspace_id, project_id, entity_id, relationship, created_by)
  ON public.core_project_entities TO authenticated;
GRANT DELETE ON public.core_project_entities TO authenticated;

CREATE POLICY core_entities_select_workspace ON public.core_entities
  FOR SELECT TO authenticated USING (private.workspace_can_read(workspace_id));
CREATE POLICY core_entities_insert_workspace ON public.core_entities
  FOR INSERT TO authenticated WITH CHECK (
    private.workspace_can_write(workspace_id) AND created_by = (SELECT auth.uid())
  );
CREATE POLICY core_entities_update_workspace ON public.core_entities
  FOR UPDATE TO authenticated USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));
CREATE POLICY core_entities_delete_workspace ON public.core_entities
  FOR DELETE TO authenticated USING (private.workspace_can_write(workspace_id));

CREATE POLICY core_projects_select_workspace ON public.core_projects
  FOR SELECT TO authenticated USING (private.workspace_can_read(workspace_id));
CREATE POLICY core_projects_insert_workspace ON public.core_projects
  FOR INSERT TO authenticated WITH CHECK (
    private.workspace_can_write(workspace_id) AND created_by = (SELECT auth.uid())
  );
CREATE POLICY core_projects_update_workspace ON public.core_projects
  FOR UPDATE TO authenticated USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));
CREATE POLICY core_projects_delete_workspace ON public.core_projects
  FOR DELETE TO authenticated USING (private.workspace_can_write(workspace_id));

CREATE POLICY core_project_entities_select_workspace ON public.core_project_entities
  FOR SELECT TO authenticated USING (private.workspace_can_read(workspace_id));
CREATE POLICY core_project_entities_insert_workspace ON public.core_project_entities
  FOR INSERT TO authenticated WITH CHECK (
    private.workspace_can_write(workspace_id) AND created_by = (SELECT auth.uid())
  );
CREATE POLICY core_project_entities_delete_workspace ON public.core_project_entities
  FOR DELETE TO authenticated USING (private.workspace_can_write(workspace_id));

COMMENT ON TABLE public.core_entities IS
  'Entidades transversais do FKT Core, pertencentes a um workspace e reutilizáveis entre projectos e assuntos.';
COMMENT ON TABLE public.core_projects IS
  'Projectos transversais do FKT Core; não substituem registos de domínio dos módulos.';
COMMENT ON TABLE public.core_project_entities IS
  'Relação muitos-para-muitos entre projectos e entidades, limitada ao mesmo workspace.';

COMMIT;

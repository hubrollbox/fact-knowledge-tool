BEGIN;

-- A Core subject is a workspace-owned coordination record. It does not replace
-- module-owned dossiers or their facts, documents, evidence, and history.
CREATE TABLE public.core_subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 180),
  description text,
  subject_type text NOT NULL DEFAULT 'general'
    CHECK (subject_type IN ('general', 'client', 'project', 'legal', 'operational')),
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'in_progress', 'on_hold', 'closed', 'archived')),
  reference_code text,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT core_subjects_id_workspace_unique UNIQUE (id, workspace_id)
);

CREATE INDEX core_subjects_workspace_status_updated_idx
  ON public.core_subjects (workspace_id, status, updated_at DESC);
CREATE INDEX core_subjects_workspace_title_idx
  ON public.core_subjects (workspace_id, lower(title));

-- Explicit many-to-many links keep subjects independent from any one entity,
-- project, or task while enforcing workspace isolation at the database layer.
CREATE TABLE public.core_subject_entities (
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL,
  entity_id uuid NOT NULL,
  relationship text,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (subject_id, entity_id),
  CONSTRAINT core_subject_entities_subject_workspace_fk
    FOREIGN KEY (subject_id, workspace_id)
    REFERENCES public.core_subjects(id, workspace_id) ON DELETE CASCADE,
  CONSTRAINT core_subject_entities_entity_workspace_fk
    FOREIGN KEY (entity_id, workspace_id)
    REFERENCES public.core_entities(id, workspace_id) ON DELETE CASCADE
);

CREATE TABLE public.core_subject_projects (
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL,
  project_id uuid NOT NULL,
  relationship text,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (subject_id, project_id),
  CONSTRAINT core_subject_projects_subject_workspace_fk
    FOREIGN KEY (subject_id, workspace_id)
    REFERENCES public.core_subjects(id, workspace_id) ON DELETE CASCADE,
  CONSTRAINT core_subject_projects_project_workspace_fk
    FOREIGN KEY (project_id, workspace_id)
    REFERENCES public.core_projects(id, workspace_id) ON DELETE CASCADE
);

-- The composite unique index lets PostgreSQL enforce task/workspace consistency
-- for subject links, rather than relying on a client-side check.
CREATE UNIQUE INDEX IF NOT EXISTS core_tasks_id_workspace_unique
  ON public.core_tasks (id, workspace_id);

CREATE TABLE public.core_subject_tasks (
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL,
  task_id uuid NOT NULL,
  relationship text,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (subject_id, task_id),
  CONSTRAINT core_subject_tasks_subject_workspace_fk
    FOREIGN KEY (subject_id, workspace_id)
    REFERENCES public.core_subjects(id, workspace_id) ON DELETE CASCADE,
  CONSTRAINT core_subject_tasks_task_workspace_fk
    FOREIGN KEY (task_id, workspace_id)
    REFERENCES public.core_tasks(id, workspace_id) ON DELETE CASCADE
);

CREATE INDEX core_subject_entities_workspace_entity_idx
  ON public.core_subject_entities (workspace_id, entity_id);
CREATE INDEX core_subject_projects_workspace_project_idx
  ON public.core_subject_projects (workspace_id, project_id);
CREATE INDEX core_subject_tasks_workspace_task_idx
  ON public.core_subject_tasks (workspace_id, task_id);

CREATE TRIGGER core_subjects_set_updated_at
BEFORE UPDATE ON public.core_subjects
FOR EACH ROW EXECUTE FUNCTION private.set_core_workspace_record_updated_at();

ALTER TABLE public.core_subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.core_subject_entities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.core_subject_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.core_subject_tasks ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE
  public.core_subjects, public.core_subject_entities,
  public.core_subject_projects, public.core_subject_tasks
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE
  public.core_subjects, public.core_subject_entities,
  public.core_subject_projects, public.core_subject_tasks TO authenticated;
GRANT INSERT (workspace_id, title, description, subject_type, status, reference_code, created_by)
  ON public.core_subjects TO authenticated;
GRANT UPDATE (title, description, subject_type, status, reference_code)
  ON public.core_subjects TO authenticated;
GRANT DELETE ON public.core_subjects TO authenticated;

GRANT INSERT (workspace_id, subject_id, entity_id, relationship, created_by)
  ON public.core_subject_entities TO authenticated;
GRANT DELETE ON public.core_subject_entities TO authenticated;
GRANT INSERT (workspace_id, subject_id, project_id, relationship, created_by)
  ON public.core_subject_projects TO authenticated;
GRANT DELETE ON public.core_subject_projects TO authenticated;
GRANT INSERT (workspace_id, subject_id, task_id, relationship, created_by)
  ON public.core_subject_tasks TO authenticated;
GRANT DELETE ON public.core_subject_tasks TO authenticated;

CREATE POLICY core_subjects_select_workspace ON public.core_subjects
  FOR SELECT TO authenticated USING (private.workspace_can_read(workspace_id));
CREATE POLICY core_subjects_insert_workspace ON public.core_subjects
  FOR INSERT TO authenticated WITH CHECK (
    private.workspace_can_write(workspace_id) AND created_by = (SELECT auth.uid())
  );
CREATE POLICY core_subjects_update_workspace ON public.core_subjects
  FOR UPDATE TO authenticated USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));
CREATE POLICY core_subjects_delete_workspace ON public.core_subjects
  FOR DELETE TO authenticated USING (private.workspace_can_write(workspace_id));

CREATE POLICY core_subject_entities_select_workspace ON public.core_subject_entities
  FOR SELECT TO authenticated USING (private.workspace_can_read(workspace_id));
CREATE POLICY core_subject_entities_insert_workspace ON public.core_subject_entities
  FOR INSERT TO authenticated WITH CHECK (
    private.workspace_can_write(workspace_id) AND created_by = (SELECT auth.uid())
  );
CREATE POLICY core_subject_entities_delete_workspace ON public.core_subject_entities
  FOR DELETE TO authenticated USING (private.workspace_can_write(workspace_id));

CREATE POLICY core_subject_projects_select_workspace ON public.core_subject_projects
  FOR SELECT TO authenticated USING (private.workspace_can_read(workspace_id));
CREATE POLICY core_subject_projects_insert_workspace ON public.core_subject_projects
  FOR INSERT TO authenticated WITH CHECK (
    private.workspace_can_write(workspace_id) AND created_by = (SELECT auth.uid())
  );
CREATE POLICY core_subject_projects_delete_workspace ON public.core_subject_projects
  FOR DELETE TO authenticated USING (private.workspace_can_write(workspace_id));

CREATE POLICY core_subject_tasks_select_workspace ON public.core_subject_tasks
  FOR SELECT TO authenticated USING (private.workspace_can_read(workspace_id));
CREATE POLICY core_subject_tasks_insert_workspace ON public.core_subject_tasks
  FOR INSERT TO authenticated WITH CHECK (
    private.workspace_can_write(workspace_id) AND created_by = (SELECT auth.uid())
  );
CREATE POLICY core_subject_tasks_delete_workspace ON public.core_subject_tasks
  FOR DELETE TO authenticated USING (private.workspace_can_write(workspace_id));

COMMENT ON TABLE public.core_subjects IS
  'Assuntos transversais do FKT Core, pertencentes a um workspace e relacionáveis com entidades, projectos e tarefas.';
COMMENT ON TABLE public.core_subject_entities IS
  'Relações entre assuntos Core e entidades do mesmo workspace.';
COMMENT ON TABLE public.core_subject_projects IS
  'Relações entre assuntos Core e projectos do mesmo workspace.';
COMMENT ON TABLE public.core_subject_tasks IS
  'Relações entre assuntos Core e tarefas do mesmo workspace.';

COMMIT;

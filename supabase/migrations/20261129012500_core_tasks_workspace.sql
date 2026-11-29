-- Shared FKT Core Planner tasks. Module records remain module-owned;
-- a task may optionally point to a module record without owning that record.

CREATE TABLE public.core_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 180),
  description text,
  due_date date,
  priority text NOT NULL DEFAULT 'normal'
    CHECK (priority IN ('low', 'normal', 'high')),
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'in_progress', 'done')),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  related_module text,
  related_record_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX core_tasks_workspace_status_due_idx
  ON public.core_tasks (workspace_id, status, due_date);

CREATE INDEX core_tasks_workspace_created_idx
  ON public.core_tasks (workspace_id, created_at DESC);

ALTER TABLE public.core_tasks ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE public.core_tasks FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.core_tasks TO authenticated;
GRANT INSERT (
  workspace_id, title, description, due_date, priority, created_by,
  related_module, related_record_id
) ON public.core_tasks TO authenticated;
GRANT UPDATE (
  title, description, due_date, priority, status,
  related_module, related_record_id, updated_at
) ON public.core_tasks TO authenticated;
GRANT DELETE ON TABLE public.core_tasks TO authenticated;

CREATE POLICY core_tasks_select_workspace
  ON public.core_tasks
  FOR SELECT TO authenticated
  USING (private.workspace_can_read(workspace_id));

CREATE POLICY core_tasks_insert_workspace
  ON public.core_tasks
  FOR INSERT TO authenticated
  WITH CHECK (
    private.workspace_can_write(workspace_id)
    AND created_by = (SELECT auth.uid())
  );

CREATE POLICY core_tasks_update_workspace
  ON public.core_tasks
  FOR UPDATE TO authenticated
  USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));

CREATE POLICY core_tasks_delete_workspace
  ON public.core_tasks
  FOR DELETE TO authenticated
  USING (private.workspace_can_write(workspace_id));

COMMENT ON TABLE public.core_tasks IS
  'Tarefas transversais do FKT Core, independentes dos dossiers e entidades dos módulos.';
COMMENT ON COLUMN public.core_tasks.related_record_id IS
  'Referência opcional a um registo de módulo; não substitui a propriedade desse registo.';

BEGIN;

CREATE TABLE public.core_task_projects (
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  task_id uuid NOT NULL,
  project_id uuid NOT NULL,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (task_id, project_id),
  CONSTRAINT core_task_projects_task_workspace_fk
    FOREIGN KEY (task_id, workspace_id)
    REFERENCES public.core_tasks(id, workspace_id) ON DELETE CASCADE,
  CONSTRAINT core_task_projects_project_workspace_fk
    FOREIGN KEY (project_id, workspace_id)
    REFERENCES public.core_projects(id, workspace_id) ON DELETE CASCADE
);

CREATE INDEX core_task_projects_workspace_project_idx
  ON public.core_task_projects (workspace_id, project_id);
CREATE INDEX core_task_projects_workspace_task_idx
  ON public.core_task_projects (workspace_id, task_id);

ALTER TABLE public.core_task_projects ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE public.core_task_projects FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.core_task_projects TO authenticated;
GRANT INSERT (workspace_id, task_id, project_id, created_by)
  ON public.core_task_projects TO authenticated;
GRANT DELETE ON public.core_task_projects TO authenticated;

CREATE POLICY core_task_projects_select_workspace ON public.core_task_projects
  FOR SELECT TO authenticated
  USING (private.workspace_can_read(workspace_id));
CREATE POLICY core_task_projects_insert_workspace ON public.core_task_projects
  FOR INSERT TO authenticated
  WITH CHECK (
    private.workspace_can_write(workspace_id)
    AND created_by = (SELECT auth.uid())
  );
CREATE POLICY core_task_projects_delete_workspace ON public.core_task_projects
  FOR DELETE TO authenticated
  USING (private.workspace_can_write(workspace_id));

CREATE OR REPLACE FUNCTION public.save_core_task_projects(
  p_workspace_id uuid,
  p_task_id uuid,
  p_project_ids uuid[] DEFAULT '{}'::uuid[]
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  _project_ids uuid[];
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000';
  END IF;
  IF p_workspace_id IS NULL OR p_task_id IS NULL
     OR NOT private.workspace_can_write(p_workspace_id) THEN
    RAISE EXCEPTION 'Task not writable in this workspace' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.core_tasks
    WHERE id = p_task_id AND workspace_id = p_workspace_id
  ) THEN
    RAISE EXCEPTION 'Task not found in this workspace' USING ERRCODE = '42501';
  END IF;

  SELECT COALESCE(array_agg(DISTINCT value), '{}'::uuid[])
    INTO _project_ids
  FROM unnest(COALESCE(p_project_ids, '{}'::uuid[])) AS input(value);

  DELETE FROM public.core_task_projects
  WHERE task_id = p_task_id AND workspace_id = p_workspace_id;

  INSERT INTO public.core_task_projects (workspace_id, task_id, project_id, created_by)
  SELECT p_workspace_id, p_task_id, value, auth.uid()
  FROM unnest(_project_ids) AS input(value);
END;
$function$;

REVOKE ALL ON FUNCTION public.save_core_task_projects(uuid, uuid, uuid[])
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_core_task_projects(uuid, uuid, uuid[])
  TO authenticated;

COMMENT ON TABLE public.core_task_projects IS
  'Associação opcional e muitos-para-muitos entre tarefas Core e projectos do mesmo workspace.';
COMMENT ON FUNCTION public.save_core_task_projects(uuid, uuid, uuid[]) IS
  'Substitui atomicamente as associações directas de uma tarefa a projectos do mesmo workspace.';

COMMIT;

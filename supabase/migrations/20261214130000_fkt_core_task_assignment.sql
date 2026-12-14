-- FKT Core: task assignment to an Owner or Editor in the same workspace.
BEGIN;

ALTER TABLE public.core_tasks
  ADD COLUMN IF NOT EXISTS assigned_to uuid
  REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS core_tasks_workspace_assigned_status_idx
  ON public.core_tasks (workspace_id, assigned_to, status);

GRANT INSERT (assigned_to) ON public.core_tasks TO authenticated;
GRANT UPDATE (assigned_to) ON public.core_tasks TO authenticated;

CREATE OR REPLACE FUNCTION private.validate_core_task_assignee()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _owner_id uuid;
BEGIN
  IF NEW.assigned_to IS NULL THEN
    NEW.updated_at := pg_catalog.clock_timestamp();
    RETURN NEW;
  END IF;

  SELECT w.user_id
    INTO _owner_id
  FROM public.workspaces w
  WHERE w.id = NEW.workspace_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Workspace não encontrado' USING ERRCODE = '23503';
  END IF;

  IF NEW.assigned_to <> _owner_id
     AND NOT EXISTS (
       SELECT 1
       FROM public.workspace_members wm
       WHERE wm.workspace_id = NEW.workspace_id
         AND wm.user_id = NEW.assigned_to
         AND wm.role = 'editor'
     ) THEN
    RAISE EXCEPTION 'A tarefa só pode ser atribuída ao Owner ou a um Editor do mesmo workspace'
      USING ERRCODE = '23514';
  END IF;

  NEW.updated_at := pg_catalog.clock_timestamp();
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.validate_core_task_assignee() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS core_tasks_validate_assignee ON public.core_tasks;
CREATE TRIGGER core_tasks_validate_assignee
  BEFORE INSERT OR UPDATE OF assigned_to, workspace_id
  ON public.core_tasks
  FOR EACH ROW
  EXECUTE FUNCTION private.validate_core_task_assignee();

CREATE OR REPLACE FUNCTION private.clear_core_task_assignment_on_member_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN
    UPDATE public.core_tasks t
    SET assigned_to = NULL,
        updated_at = pg_catalog.clock_timestamp()
    WHERE t.workspace_id = OLD.workspace_id
      AND t.assigned_to = OLD.user_id
      AND NOT EXISTS (
        SELECT 1 FROM public.workspaces w
        WHERE w.id = OLD.workspace_id AND w.user_id = OLD.user_id
      );
    RETURN OLD;
  END IF;

  IF NEW.role IS DISTINCT FROM 'editor' THEN
    UPDATE public.core_tasks t
    SET assigned_to = NULL,
        updated_at = pg_catalog.clock_timestamp()
    WHERE t.workspace_id = OLD.workspace_id
      AND t.assigned_to = OLD.user_id
      AND NOT EXISTS (
        SELECT 1 FROM public.workspaces w
        WHERE w.id = OLD.workspace_id AND w.user_id = OLD.user_id
      );
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.clear_core_task_assignment_on_member_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS workspace_members_clear_core_task_assignment ON public.workspace_members;
CREATE TRIGGER workspace_members_clear_core_task_assignment
  AFTER DELETE OR UPDATE OF role
  ON public.workspace_members
  FOR EACH ROW
  EXECUTE FUNCTION private.clear_core_task_assignment_on_member_change();

CREATE OR REPLACE FUNCTION public.fkt_core_task_assignees(_workspace_id uuid)
RETURNS TABLE (
  user_id uuid,
  display_name text,
  workspace_role text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT private.workspace_can_read(_workspace_id) THEN
    RAISE EXCEPTION 'Acesso reservado a membros do workspace'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT eligible.user_id,
         COALESCE(NULLIF(pg_catalog.btrim(up.display_name), ''), eligible.fallback_name),
         eligible.workspace_role
  FROM (
    SELECT w.user_id, 'owner'::text AS workspace_role, 'Proprietário'::text AS fallback_name
    FROM public.workspaces w
    WHERE w.id = _workspace_id
    UNION
    SELECT wm.user_id, 'editor'::text, 'Editor (nome não definido)'::text
    FROM public.workspace_members wm
    WHERE wm.workspace_id = _workspace_id
      AND wm.role = 'editor'
      AND wm.user_id <> (SELECT w.user_id FROM public.workspaces w WHERE w.id = _workspace_id)
  ) eligible
  LEFT JOIN public.user_profiles up ON up.user_id = eligible.user_id
  ORDER BY CASE eligible.workspace_role WHEN 'owner' THEN 0 ELSE 1 END,
           COALESCE(NULLIF(pg_catalog.btrim(up.display_name), ''), eligible.fallback_name);
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_core_task_assignees(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_core_task_assignees(uuid) TO authenticated;

COMMENT ON COLUMN public.core_tasks.assigned_to IS
  'Utilizador responsável pela tarefa Core; só Owner ou Editor do mesmo workspace. NULL significa sem atribuição.';

COMMIT;

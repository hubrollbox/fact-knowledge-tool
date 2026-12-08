-- Restrict Works budget approver assignment to the workspace owner or Global Admin.
-- Public RPC remains SECURITY INVOKER; privileged work is isolated in private schema.
BEGIN;

CREATE OR REPLACE FUNCTION private.works_assign_budget_approver(
  p_workspace_id uuid,
  p_obra_id uuid,
  p_user_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_is_global_admin boolean := false;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória' USING ERRCODE = '42501';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.fkt_global_admins ga
    WHERE ga.user_id = v_actor
  ) INTO v_is_global_admin;

  IF NOT v_is_global_admin
     AND NOT private.workspace_is_owner(p_workspace_id) THEN
    RAISE EXCEPTION 'Apenas o proprietário do workspace ou o Administrador Global pode designar o aprovador'
      USING ERRCODE = '42501';
  END IF;

  PERFORM 1
  FROM public.obras o
  WHERE o.id = p_obra_id
    AND o.workspace_id = p_workspace_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Obra não encontrada neste workspace' USING ERRCODE = 'P0002';
  END IF;

  IF p_user_id IS NULL THEN
    DELETE FROM public.obras_orcamento_aprovadores a
    WHERE a.workspace_id = p_workspace_id
      AND a.obra_id = p_obra_id;
    RETURN;
  END IF;

  IF p_user_id = v_actor THEN
    RAISE EXCEPTION 'Não pode designar-se a si próprio como aprovador'
      USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    WHERE wm.workspace_id = p_workspace_id
      AND wm.user_id = p_user_id
      AND wm.role IN ('owner', 'editor')
  ) THEN
    RAISE EXCEPTION 'O aprovador tem de ser proprietário ou editor do workspace'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.obras_orcamento_aprovadores (
    workspace_id, obra_id, user_id, assigned_by, assigned_at
  ) VALUES (
    p_workspace_id, p_obra_id, p_user_id, v_actor, clock_timestamp()
  )
  ON CONFLICT (obra_id) DO UPDATE
  SET workspace_id = EXCLUDED.workspace_id,
      user_id = EXCLUDED.user_id,
      assigned_by = EXCLUDED.assigned_by,
      assigned_at = EXCLUDED.assigned_at;
END;
$function$;

REVOKE ALL ON FUNCTION private.works_assign_budget_approver(uuid, uuid, uuid)
  FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated;
GRANT EXECUTE ON FUNCTION private.works_assign_budget_approver(uuid, uuid, uuid)
  TO authenticated;

-- Expose only an invoker wrapper to PostgREST. The private implementation
-- performs all authorization checks before using its definer privileges.
CREATE OR REPLACE FUNCTION public.works_assign_budget_approver(
  p_workspace_id uuid,
  p_obra_id uuid,
  p_user_id uuid
)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.works_assign_budget_approver(
    p_workspace_id, p_obra_id, p_user_id
  );
$function$;

REVOKE ALL ON FUNCTION public.works_assign_budget_approver(uuid, uuid, uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.works_assign_budget_approver(uuid, uuid, uuid)
  TO authenticated;

-- RLS alone is not enough: remove table privileges so no authenticated caller
-- can bypass the RPC through direct INSERT/UPDATE/DELETE.
DROP POLICY IF EXISTS obras_orcamento_aprovadores_insert
  ON public.obras_orcamento_aprovadores;
DROP POLICY IF EXISTS obras_orcamento_aprovadores_update
  ON public.obras_orcamento_aprovadores;
DROP POLICY IF EXISTS obras_orcamento_aprovadores_delete
  ON public.obras_orcamento_aprovadores;

REVOKE INSERT, UPDATE, DELETE
  ON TABLE public.obras_orcamento_aprovadores
  FROM PUBLIC, anon, authenticated;
GRANT SELECT
  ON TABLE public.obras_orcamento_aprovadores
  TO authenticated;

COMMIT;

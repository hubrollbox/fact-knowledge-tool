-- Allow workspace Owners and the Global Admin to read the Works approver context.
-- Regular workspace members may read the current approver, but only Owners and
-- the Global Admin receive the member list needed to configure an assignment.
BEGIN;

CREATE OR REPLACE FUNCTION private.works_get_budget_approver_context(
  p_workspace_id uuid,
  p_obra_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_is_global_admin boolean := false;
  v_is_owner boolean := false;
  v_can_read boolean := false;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória' USING ERRCODE = '42501';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.fkt_global_admins ga WHERE ga.user_id = v_actor
  ) INTO v_is_global_admin;

  v_is_owner := private.workspace_is_owner(p_workspace_id);
  v_can_read := private.obras_can_read(p_workspace_id);

  IF NOT v_is_global_admin AND NOT v_is_owner AND NOT v_can_read THEN
    RAISE EXCEPTION 'Sem acesso ao contexto de aprovação desta obra'
      USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.obras o
    WHERE o.id = p_obra_id AND o.workspace_id = p_workspace_id
  ) THEN
    RAISE EXCEPTION 'Obra não encontrada neste workspace' USING ERRCODE = 'P0002';
  END IF;

  RETURN jsonb_build_object(
    'approver', (
      SELECT jsonb_build_object('user_id', a.user_id, 'assigned_at', a.assigned_at)
      FROM public.obras_orcamento_aprovadores a
      WHERE a.workspace_id = p_workspace_id AND a.obra_id = p_obra_id
    ),
    'members', CASE WHEN v_is_global_admin OR v_is_owner THEN
      COALESCE((
        SELECT jsonb_agg(
          jsonb_build_object('user_id', wm.user_id, 'role', wm.role)
          ORDER BY CASE wm.role WHEN 'owner' THEN 0 ELSE 1 END, wm.user_id
        )
        FROM public.workspace_members wm
        WHERE wm.workspace_id = p_workspace_id AND wm.role IN ('owner', 'editor')
      ), '[]'::jsonb)
    ELSE '[]'::jsonb END
  );
END;
$function$;

REVOKE ALL ON FUNCTION private.works_get_budget_approver_context(uuid, uuid)
  FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated;
GRANT EXECUTE ON FUNCTION private.works_get_budget_approver_context(uuid, uuid)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.works_get_budget_approver_context(
  p_workspace_id uuid,
  p_obra_id uuid
)
RETURNS jsonb
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.works_get_budget_approver_context(p_workspace_id, p_obra_id);
$function$;

REVOKE ALL ON FUNCTION public.works_get_budget_approver_context(uuid, uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.works_get_budget_approver_context(uuid, uuid)
  TO authenticated;

COMMIT;

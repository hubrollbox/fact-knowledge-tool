BEGIN;

CREATE OR REPLACE FUNCTION public.workspace_member_email_exists(
  _workspace_id uuid,
  _email text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspaces w
    JOIN auth.users u ON u.id = w.user_id
    WHERE w.id = _workspace_id
      AND lower(btrim(u.email)) = lower(btrim(_email))
  ) OR EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    JOIN auth.users u ON u.id = wm.user_id
    WHERE wm.workspace_id = _workspace_id
      AND lower(btrim(u.email)) = lower(btrim(_email))
  );
$function$;

REVOKE ALL ON FUNCTION public.workspace_member_email_exists(uuid, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.workspace_member_email_exists(uuid, text)
  TO service_role;

CREATE OR REPLACE FUNCTION public.remove_core_workspace_member(
  _workspace_id uuid,
  _member_user_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_owner_id uuid;
  v_removed_id uuid;
BEGIN
  SELECT w.user_id INTO v_owner_id
  FROM public.workspaces w
  WHERE w.id = _workspace_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Workspace não encontrado' USING ERRCODE = 'P0002';
  END IF;

  IF _member_user_id = v_owner_id THEN
    RAISE EXCEPTION 'O titular do workspace não pode ser removido'
      USING ERRCODE = '42501';
  END IF;

  IF EXISTS (SELECT 1 FROM public.fkt_global_admins ga WHERE ga.user_id = _member_user_id) THEN
    RAISE EXCEPTION 'Um Administrador Global não pode ser removido da equipa'
      USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.workspace_members wm
  WHERE wm.workspace_id = _workspace_id
    AND wm.user_id = _member_user_id
    AND wm.role IN ('editor', 'viewer')
  RETURNING wm.user_id INTO v_removed_id;

  IF v_removed_id IS NULL THEN
    RAISE EXCEPTION 'Membro não encontrado ou com papel não removível'
      USING ERRCODE = 'P0002';
  END IF;

  RETURN v_removed_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.remove_core_workspace_member(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.remove_core_workspace_member(uuid, uuid)
  TO service_role;

COMMIT;

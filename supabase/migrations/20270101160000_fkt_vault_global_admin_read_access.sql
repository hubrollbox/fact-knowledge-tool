BEGIN;

-- Global Admin has Owner-equivalent Core access without becoming a workspace member.
-- Keep the check inside the server-side helper used by all Cofre read operations.
CREATE OR REPLACE FUNCTION private.fkt_vault_actor_is_workspace_owner(
  _workspace_id uuid,
  _actor_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT _workspace_id IS NOT NULL
     AND _actor_id IS NOT NULL
     AND (
       EXISTS (
         SELECT 1 FROM public.workspaces w
         WHERE w.id = _workspace_id AND w.user_id = _actor_id
       )
       OR EXISTS (
         SELECT 1 FROM public.fkt_global_admins ga
         WHERE ga.user_id = _actor_id
       )
     );
$function$;

REVOKE ALL ON FUNCTION private.fkt_vault_actor_is_workspace_owner(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.fkt_vault_actor_is_workspace_owner(uuid, uuid)
  TO service_role;

COMMENT ON FUNCTION private.fkt_vault_actor_is_workspace_owner(uuid, uuid) IS
  'Confirma o Owner do workspace ou Administrador Global com acesso Core equivalente; apenas service_role.';

COMMIT;

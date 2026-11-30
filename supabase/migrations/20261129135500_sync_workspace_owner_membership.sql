-- Ensure the workspace owner is also represented as a member.
-- Professional profiles and designated approvers have a composite FK to workspace_members.
CREATE OR REPLACE FUNCTION private.sync_workspace_owner_membership()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.user_id IS DISTINCT FROM NEW.user_id THEN
    UPDATE public.workspace_members
    SET role = 'viewer', updated_at = clock_timestamp()
    WHERE workspace_id = NEW.id
      AND user_id = OLD.user_id
      AND role = 'owner';
  END IF;

  INSERT INTO public.workspace_members (workspace_id, user_id, role)
  VALUES (NEW.id, NEW.user_id, 'owner')
  ON CONFLICT (workspace_id, user_id)
  DO UPDATE SET role = 'owner', updated_at = clock_timestamp();

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.sync_workspace_owner_membership() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS sync_workspace_owner_membership ON public.workspaces;
CREATE TRIGGER sync_workspace_owner_membership
AFTER INSERT OR UPDATE OF user_id ON public.workspaces
FOR EACH ROW
EXECUTE FUNCTION private.sync_workspace_owner_membership();

-- Repair existing workspaces without changing any other member's role.
INSERT INTO public.workspace_members (workspace_id, user_id, role)
SELECT w.id, w.user_id, 'owner'
FROM public.workspaces w
ON CONFLICT (workspace_id, user_id)
DO UPDATE SET role = 'owner', updated_at = clock_timestamp();

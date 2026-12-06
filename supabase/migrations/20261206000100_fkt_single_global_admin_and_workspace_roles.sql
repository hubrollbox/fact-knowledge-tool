-- FKT Core authorization: one platform administrator and no admin workspace role.
-- Existing legacy rows are deliberately preserved; this migration does not promote,
-- demote, delete or reassign any account or membership.

DO $$
BEGIN
  IF (SELECT count(*) FROM public.fkt_global_admins) > 1 THEN
    RAISE EXCEPTION 'FKT has multiple Global Admin records. Reconcile identities manually before applying singleton enforcement.';
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS fkt_global_admins_singleton_idx
  ON public.fkt_global_admins ((true));

-- The normal console must never create or remove Global Admins.
DROP FUNCTION IF EXISTS public.fkt_global_admin_add(text, text);
DROP FUNCTION IF EXISTS public.fkt_global_admin_remove(text, text);
DROP FUNCTION IF EXISTS private.fkt_global_admin_add(text, text);
DROP FUNCTION IF EXISTS private.fkt_global_admin_remove(text, text);

-- Workspace membership is limited to Editor and Viewer.
-- NOT VALID preserves legacy rows for a reviewed reconciliation, while enforcing
-- the new rule for every new or updated membership row.
ALTER TABLE public.workspace_members
  DROP CONSTRAINT IF EXISTS workspace_members_role_check;
ALTER TABLE public.workspace_members
  ADD CONSTRAINT workspace_members_role_check
  CHECK (role IN ('owner', 'editor', 'viewer')) NOT VALID;

-- Owner authority comes only from workspaces.user_id. Legacy 'admin' memberships
-- do not grant write access.
CREATE OR REPLACE FUNCTION private.workspace_can_write(_ws uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
  SELECT COALESCE(
    private.workspace_role_for_current_user(_ws) IN ('owner', 'editor'),
    false
  );
$$;

CREATE OR REPLACE FUNCTION public.workspace_can_write(_ws uuid, _uid uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.workspace_role_for_user(_ws, _uid) IN ('owner', 'editor');
$$;

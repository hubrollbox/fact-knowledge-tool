-- FKT Core: finalise the single Global Admin and Owner/Editor/Viewer model.
-- This migration follows the already-published 20261206140000 migration.
-- Legacy memberships are retained for explicit data reconciliation.

DO $$
BEGIN
  IF (SELECT count(*) FROM public.fkt_global_admins) > 1 THEN
    RAISE EXCEPTION 'FKT authorization migration stopped: more than one Global Admin exists. Reconcile the registry before applying.';
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS fkt_global_admins_singleton_idx
  ON public.fkt_global_admins ((true));

-- Remove normal application RPCs for changing the Global Admin registry.
DROP FUNCTION IF EXISTS public.fkt_global_admin_add(text, text);
DROP FUNCTION IF EXISTS public.fkt_global_admin_remove(text, text);
DROP FUNCTION IF EXISTS private.fkt_global_admin_add(text, text);
DROP FUNCTION IF EXISTS private.fkt_global_admin_remove(text, text);

-- Existing invalid rows are retained; all new/updated memberships use only
-- the internal Owner representation, Editor or Viewer.
ALTER TABLE public.workspace_members
  DROP CONSTRAINT IF EXISTS workspace_members_role_check;

ALTER TABLE public.workspace_members
  ADD CONSTRAINT workspace_members_role_check
  CHECK (role IN ('owner', 'editor', 'viewer')) NOT VALID;

-- Owner authority comes only from workspaces.user_id. Legacy admin memberships
-- and forged Owner rows for other users resolve to no Core role.
CREATE OR REPLACE FUNCTION private.workspace_role_for_current_user(_ws uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
  SELECT CASE
    WHEN EXISTS (
      SELECT 1
      FROM public.workspaces w
      WHERE w.id = _ws AND w.user_id = (SELECT auth.uid())
    ) THEN 'owner'
    ELSE (
      SELECT CASE
        WHEN wm.role IN ('editor', 'viewer') THEN wm.role
        ELSE NULL
      END
      FROM public.workspace_members wm
      WHERE wm.workspace_id = _ws
        AND wm.user_id = (SELECT auth.uid())
      LIMIT 1
    )
  END;
$$;

CREATE OR REPLACE FUNCTION public.workspace_role_for_user(_ws uuid, _uid uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public, auth
AS $$
  SELECT CASE
    WHEN _uid IS NULL OR _uid IS DISTINCT FROM (SELECT auth.uid()) THEN NULL
    WHEN EXISTS (
      SELECT 1
      FROM public.workspaces w
      WHERE w.id = _ws AND w.user_id = _uid
    ) THEN 'owner'
    ELSE (
      SELECT CASE
        WHEN wm.role IN ('editor', 'viewer') THEN wm.role
        ELSE NULL
      END
      FROM public.workspace_members wm
      WHERE wm.workspace_id = _ws
        AND wm.user_id = _uid
      LIMIT 1
    )
  END;
$$;

REVOKE ALL ON FUNCTION private.workspace_role_for_current_user(uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.workspace_role_for_current_user(uuid)
  TO authenticated;
REVOKE ALL ON FUNCTION public.workspace_role_for_user(uuid, uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.workspace_role_for_user(uuid, uuid)
  TO authenticated;

-- The Owner row exists for relational references only. It must always match
-- workspaces.user_id and cannot be assigned, transferred or removed by clients.
CREATE OR REPLACE FUNCTION private.enforce_workspace_owner_membership()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _owner_id uuid;
  _old_owner_id uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    SELECT w.user_id INTO _owner_id
    FROM public.workspaces w
    WHERE w.id = OLD.workspace_id;

    IF _owner_id = OLD.user_id AND pg_trigger_depth() = 1 THEN
      RAISE EXCEPTION 'A membership interna do Owner não pode ser removida'
        USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    SELECT w.user_id INTO _old_owner_id
    FROM public.workspaces w
    WHERE w.id = OLD.workspace_id;

    IF _old_owner_id = OLD.user_id
      AND (
        NEW.workspace_id IS DISTINCT FROM OLD.workspace_id
        OR NEW.user_id IS DISTINCT FROM OLD.user_id
        OR NEW.role IS DISTINCT FROM 'owner'
      ) THEN
      RAISE EXCEPTION 'A representação interna do Owner não pode ser transferida ou alterada'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  SELECT w.user_id INTO _owner_id
  FROM public.workspaces w
  WHERE w.id = NEW.workspace_id;

  IF _owner_id IS NULL THEN
    RAISE EXCEPTION 'Workspace inexistente'
      USING ERRCODE = '23503';
  END IF;

  IF NEW.user_id = _owner_id AND NEW.role IS DISTINCT FROM 'owner' THEN
    RAISE EXCEPTION 'O titular do workspace mantém a representação interna Owner'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.role = 'owner' AND NEW.user_id IS DISTINCT FROM _owner_id THEN
    RAISE EXCEPTION 'Só o titular indicado em workspaces.user_id pode ter a representação interna Owner'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.enforce_workspace_owner_membership()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS workspace_members_owner_representation_guard
  ON public.workspace_members;
CREATE TRIGGER workspace_members_owner_representation_guard
  BEFORE INSERT OR UPDATE OR DELETE
  ON public.workspace_members
  FOR EACH ROW
  EXECUTE FUNCTION private.enforce_workspace_owner_membership();

-- Ensure every existing workspace has the internal Owner row. This does not
-- convert any other member or change legacy memberships.
INSERT INTO public.workspace_members (workspace_id, user_id, role)
SELECT w.id, w.user_id, 'owner'
FROM public.workspaces w
ON CONFLICT (workspace_id, user_id)
DO UPDATE SET role = 'owner', updated_at = clock_timestamp();

COMMENT ON FUNCTION private.workspace_role_for_current_user(uuid) IS
  'Resolve apenas Owner real, Editor ou Viewer; memberships legadas admin e Owner forjado não conferem acesso Core.';

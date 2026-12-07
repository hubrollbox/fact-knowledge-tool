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


-- Rebuild every Vet policy, including legacy names not covered by the earlier
-- prefix-based cleanup. No policy may keep direct owner/admin membership checks.
DO $$
DECLARE
  _policy record;
BEGIN
  FOR _policy IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN (
        'canil_animais',
        'canil_ninhadas',
        'canil_cachorros',
        'canil_registos_clinicos',
        'canil_reservas'
      )
  LOOP
    EXECUTE format('DROP POLICY %I ON %I.%I',
      _policy.policyname, _policy.schemaname, _policy.tablename);
  END LOOP;
END;
$$;

ALTER TABLE public.canil_animais ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.canil_ninhadas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.canil_cachorros ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.canil_registos_clinicos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.canil_reservas ENABLE ROW LEVEL SECURITY;

CREATE POLICY canil_animais_select ON public.canil_animais
  FOR SELECT TO authenticated USING (private.workspace_can_read(workspace_id));
CREATE POLICY canil_animais_insert ON public.canil_animais
  FOR INSERT TO authenticated WITH CHECK (private.workspace_can_write(workspace_id));
CREATE POLICY canil_animais_update ON public.canil_animais
  FOR UPDATE TO authenticated USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));
CREATE POLICY canil_animais_delete ON public.canil_animais
  FOR DELETE TO authenticated USING (private.workspace_can_write(workspace_id));

CREATE POLICY canil_ninhadas_select ON public.canil_ninhadas
  FOR SELECT TO authenticated USING (private.workspace_can_read(workspace_id));
CREATE POLICY canil_ninhadas_insert ON public.canil_ninhadas
  FOR INSERT TO authenticated WITH CHECK (private.workspace_can_write(workspace_id));
CREATE POLICY canil_ninhadas_update ON public.canil_ninhadas
  FOR UPDATE TO authenticated USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));
CREATE POLICY canil_ninhadas_delete ON public.canil_ninhadas
  FOR DELETE TO authenticated USING (private.workspace_can_write(workspace_id));

CREATE POLICY canil_cachorros_select ON public.canil_cachorros
  FOR SELECT TO authenticated USING (private.workspace_can_read(workspace_id));
CREATE POLICY canil_cachorros_insert ON public.canil_cachorros
  FOR INSERT TO authenticated WITH CHECK (private.workspace_can_write(workspace_id));
CREATE POLICY canil_cachorros_update ON public.canil_cachorros
  FOR UPDATE TO authenticated USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));
CREATE POLICY canil_cachorros_delete ON public.canil_cachorros
  FOR DELETE TO authenticated USING (private.workspace_can_write(workspace_id));

CREATE POLICY canil_clinico_select ON public.canil_registos_clinicos
  FOR SELECT TO authenticated USING (private.workspace_can_read(workspace_id));
CREATE POLICY canil_clinico_insert ON public.canil_registos_clinicos
  FOR INSERT TO authenticated WITH CHECK (private.workspace_can_write(workspace_id));
CREATE POLICY canil_clinico_update ON public.canil_registos_clinicos
  FOR UPDATE TO authenticated USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));
CREATE POLICY canil_clinico_delete ON public.canil_registos_clinicos
  FOR DELETE TO authenticated USING (private.workspace_can_write(workspace_id));

CREATE POLICY canil_reservas_select ON public.canil_reservas
  FOR SELECT TO authenticated USING (private.workspace_can_read(workspace_id));
CREATE POLICY canil_reservas_insert ON public.canil_reservas
  FOR INSERT TO authenticated WITH CHECK (private.workspace_can_write(workspace_id));
CREATE POLICY canil_reservas_update ON public.canil_reservas
  FOR UPDATE TO authenticated USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));
CREATE POLICY canil_reservas_delete ON public.canil_reservas
  FOR DELETE TO authenticated USING (private.workspace_can_write(workspace_id));


-- SECURITY DEFINER helper avoids self-referential RLS when a manager
-- needs to read the membership roster for offboarding during suspension.
CREATE OR REPLACE FUNCTION private.inspect_has_active_manager_membership(
  _organisation_id uuid,
  _establishment_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.inspect_establishment_memberships m
      JOIN public.inspect_organisations io
        ON io.id = m.inspect_organisation_id
      WHERE m.inspect_organisation_id = _organisation_id
        AND m.establishment_id = _establishment_id
        AND m.user_id = (SELECT auth.uid())
        AND m.role = 'manager'
        AND m.valid_from <= clock_timestamp()
        AND (m.valid_until IS NULL OR m.valid_until > clock_timestamp())
        AND private.workspace_can_write(io.workspace_id)
    );
$function$;

REVOKE ALL ON FUNCTION private.inspect_has_active_manager_membership(uuid, uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.inspect_has_active_manager_membership(uuid, uuid)
  TO authenticated;

-- Managers retain historical membership visibility during suspension so they
-- can offboard staff. Active-operation checks remain separate and still block
-- new grants or operational writes while the establishment is inactive.
DROP POLICY IF EXISTS inspect_establishment_memberships_select
  ON public.inspect_establishment_memberships;
CREATE POLICY inspect_establishment_memberships_select
  ON public.inspect_establishment_memberships
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.inspect_organisations io
      WHERE io.id = inspect_establishment_memberships.inspect_organisation_id
        AND (
          private.workspace_role_for_current_user(io.workspace_id) = 'owner'
          OR private.inspect_has_active_manager_membership(
            inspect_establishment_memberships.inspect_organisation_id,
            inspect_establishment_memberships.establishment_id
          )
        )
    )
  );

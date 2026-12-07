-- FKT Core authorization: one platform administrator and no admin workspace role.
-- Owner is derived from workspaces.user_id. The Owner row in workspace_members
-- is an internal relational representation and cannot be assigned by clients.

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

-- Keep historical rows for explicit reconciliation. New and updated rows may
-- use only the Owner's internal row, Editor or Viewer.
ALTER TABLE public.workspace_members
  DROP CONSTRAINT IF EXISTS workspace_members_role_check;

ALTER TABLE public.workspace_members
  ADD CONSTRAINT workspace_members_role_check
  CHECK (role IN ('owner', 'editor', 'viewer')) NOT VALID;

-- Resolve Owner from workspaces.user_id, never from a membership role.
-- Legacy admin and forged Owner membership rows resolve to no Core access.
CREATE OR REPLACE FUNCTION private.workspace_role_for_current_user(_ws uuid)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
  SELECT CASE
    WHEN EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = _ws AND w.user_id = (SELECT auth.uid())
    ) THEN 'owner'
    ELSE (
      SELECT CASE WHEN wm.role IN ('editor', 'viewer') THEN wm.role ELSE NULL END
      FROM public.workspace_members wm
      WHERE wm.workspace_id = _ws AND wm.user_id = (SELECT auth.uid())
      LIMIT 1
    )
  END;
$$;

CREATE OR REPLACE FUNCTION public.workspace_role_for_user(_ws uuid, _uid uuid)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $role$
  SELECT CASE
    WHEN _uid IS NULL OR _uid IS DISTINCT FROM (SELECT auth.uid()) THEN NULL
    WHEN EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = _ws AND w.user_id = _uid
    ) THEN 'owner'
    ELSE (
      SELECT CASE WHEN wm.role IN ('editor', 'viewer') THEN wm.role ELSE NULL END
      FROM public.workspace_members wm
      WHERE wm.workspace_id = _ws AND wm.user_id = _uid
      LIMIT 1
    )
  END;
$role$;

REVOKE ALL ON FUNCTION public.workspace_role_for_user(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.workspace_role_for_user(uuid, uuid) TO authenticated;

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
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$ SELECT COALESCE(public.workspace_role_for_user(_ws, _uid) IN ('owner', 'editor'), false); $$;

COMMENT ON FUNCTION private.workspace_can_write(uuid) IS
  'Permite escrita apenas ao Owner real do workspace ou a um Editor.';

-- The Owner membership row exists only as an internal representation needed by
-- existing relational references. It must always match workspaces.user_id and
-- cannot be assigned to another user, downgraded or deleted by a client.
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


-- Re-assert the Works photo-removal privilege under the Core role model.
-- The historical implementation accepted the removed workspace role "admin".
CREATE OR REPLACE FUNCTION private.obras_remover_foto_privileged(
  p_foto_id uuid,
  p_motivo text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_workspace_id uuid;
  v_removed_at timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'É necessário iniciar sessão' USING ERRCODE = '42501';
  END IF;

  IF p_motivo IS NULL OR length(btrim(p_motivo)) = 0 THEN
    RAISE EXCEPTION 'O motivo da remoção é obrigatório' USING ERRCODE = '22023';
  END IF;
  IF length(btrim(p_motivo)) > 1000 THEN
    RAISE EXCEPTION 'O motivo da remoção não pode exceder 1000 caracteres' USING ERRCODE = '22023';
  END IF;

  SELECT f.workspace_id, f.removed_at
    INTO v_workspace_id, v_removed_at
  FROM public.obras_fotos AS f
  WHERE f.id = p_foto_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Fotografia não encontrada' USING ERRCODE = 'P0002';
  END IF;

  IF private.workspace_role_for_current_user(v_workspace_id) IS DISTINCT FROM 'owner' THEN
    RAISE EXCEPTION 'Apenas o Owner do workspace pode remover uma fotografia'
      USING ERRCODE = '42501';
  END IF;

  IF v_removed_at IS NOT NULL THEN
    RAISE EXCEPTION 'A fotografia já foi marcada como removida' USING ERRCODE = '23505';
  END IF;

  UPDATE public.obras_fotos
  SET removed_at = clock_timestamp(),
      removed_by = auth.uid(),
      removal_reason = btrim(p_motivo)
  WHERE id = p_foto_id
  RETURNING removed_at INTO v_removed_at;

  RETURN p_foto_id;
END;
$$;

REVOKE ALL ON FUNCTION private.obras_remover_foto_privileged(uuid, text)
  FROM PUBLIC, anon, authenticated;


-- Vet previously duplicated Core role checks directly in RLS and accepted
-- legacy "admin" memberships. Replace every policy with the shared Core gates.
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

CREATE POLICY canil_animais_select
  ON public.canil_animais FOR SELECT TO authenticated
  USING (private.workspace_can_read(workspace_id));
CREATE POLICY canil_animais_insert
  ON public.canil_animais FOR INSERT TO authenticated
  WITH CHECK (private.workspace_can_write(workspace_id));
CREATE POLICY canil_animais_update
  ON public.canil_animais FOR UPDATE TO authenticated
  USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));
CREATE POLICY canil_animais_delete
  ON public.canil_animais FOR DELETE TO authenticated
  USING (private.workspace_can_write(workspace_id));

CREATE POLICY canil_ninhadas_select
  ON public.canil_ninhadas FOR SELECT TO authenticated
  USING (private.workspace_can_read(workspace_id));
CREATE POLICY canil_ninhadas_insert
  ON public.canil_ninhadas FOR INSERT TO authenticated
  WITH CHECK (private.workspace_can_write(workspace_id));
CREATE POLICY canil_ninhadas_update
  ON public.canil_ninhadas FOR UPDATE TO authenticated
  USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));
CREATE POLICY canil_ninhadas_delete
  ON public.canil_ninhadas FOR DELETE TO authenticated
  USING (private.workspace_can_write(workspace_id));

CREATE POLICY canil_cachorros_select
  ON public.canil_cachorros FOR SELECT TO authenticated
  USING (private.workspace_can_read(workspace_id));
CREATE POLICY canil_cachorros_insert
  ON public.canil_cachorros FOR INSERT TO authenticated
  WITH CHECK (private.workspace_can_write(workspace_id));
CREATE POLICY canil_cachorros_update
  ON public.canil_cachorros FOR UPDATE TO authenticated
  USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));
CREATE POLICY canil_cachorros_delete
  ON public.canil_cachorros FOR DELETE TO authenticated
  USING (private.workspace_can_write(workspace_id));

CREATE POLICY canil_registos_clinicos_select
  ON public.canil_registos_clinicos FOR SELECT TO authenticated
  USING (private.workspace_can_read(workspace_id));
CREATE POLICY canil_registos_clinicos_insert
  ON public.canil_registos_clinicos FOR INSERT TO authenticated
  WITH CHECK (private.workspace_can_write(workspace_id));
CREATE POLICY canil_registos_clinicos_update
  ON public.canil_registos_clinicos FOR UPDATE TO authenticated
  USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));
CREATE POLICY canil_registos_clinicos_delete
  ON public.canil_registos_clinicos FOR DELETE TO authenticated
  USING (private.workspace_can_write(workspace_id));

CREATE POLICY canil_reservas_select
  ON public.canil_reservas FOR SELECT TO authenticated
  USING (private.workspace_can_read(workspace_id));
CREATE POLICY canil_reservas_insert
  ON public.canil_reservas FOR INSERT TO authenticated
  WITH CHECK (private.workspace_can_write(workspace_id));
CREATE POLICY canil_reservas_update
  ON public.canil_reservas FOR UPDATE TO authenticated
  USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));
CREATE POLICY canil_reservas_delete
  ON public.canil_reservas FOR DELETE TO authenticated
  USING (private.workspace_can_write(workspace_id));

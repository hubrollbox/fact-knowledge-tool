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


-- Inspect operational membership management must not recognise the removed
-- Core admin role or accept legacy admin memberships as valid targets.
CREATE OR REPLACE FUNCTION private.inspect_can_manage_establishment_membership(
  _organisation_id uuid,
  _establishment_id uuid,
  _target_user_id uuid,
  _target_role text,
  _operation text
)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth, private
AS $function$
DECLARE
  _workspace_id uuid;
  _actor_id uuid := (SELECT auth.uid());
  _core_role text;
BEGIN
  IF _actor_id IS NULL
    OR _target_user_id IS NULL
    OR _target_user_id = _actor_id
    OR _operation IS NULL
    OR _operation NOT IN ('grant', 'revoke')
    OR _target_role IS NULL
    OR _target_role NOT IN ('manager', 'haccp_responsible', 'staff') THEN
    RETURN false;
  END IF;

  SELECT io.workspace_id
    INTO _workspace_id
  FROM public.inspect_organisations io
  JOIN public.inspect_establishments e
    ON e.inspect_organisation_id = io.id
  WHERE io.id = _organisation_id
    AND e.id = _establishment_id
    AND (
      _operation = 'revoke'
      OR (io.status = 'active' AND e.status = 'active')
    );

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  PERFORM 1
  FROM public.inspect_establishments e
  WHERE e.id = _establishment_id
    AND e.inspect_organisation_id = _organisation_id
  FOR UPDATE;

  _core_role := private.workspace_role_for_current_user(_workspace_id);

  IF _operation = 'grant' THEN
    -- Manager, HACCP-responsible and staff are write-capable Inspect roles.
    -- Only a real Core Owner or Editor may receive them.
    IF NOT (
      EXISTS (
        SELECT 1 FROM public.workspaces w
        WHERE w.id = _workspace_id AND w.user_id = _target_user_id
      )
      OR EXISTS (
        SELECT 1 FROM public.workspace_members wm
        WHERE wm.workspace_id = _workspace_id
          AND wm.user_id = _target_user_id
          AND wm.role = 'editor'
      )
    ) THEN
      RETURN false;
    END IF;

    IF _target_role = 'manager' THEN
      RETURN _core_role = 'owner'
        AND NOT EXISTS (
          SELECT 1
          FROM public.inspect_establishment_memberships m
          WHERE m.inspect_organisation_id = _organisation_id
            AND m.establishment_id = _establishment_id
            AND m.role = 'manager'
            AND m.valid_from <= clock_timestamp()
            AND (m.valid_until IS NULL OR m.valid_until > clock_timestamp())
            AND EXISTS (
              SELECT 1
              FROM public.workspaces w
              WHERE w.id = _workspace_id
                AND (
                  w.user_id = m.user_id
                  OR EXISTS (
                    SELECT 1 FROM public.workspace_members wm
                    WHERE wm.workspace_id = w.id
                      AND wm.user_id = m.user_id
                      AND wm.role = 'editor'
                  )
                )
            )
        );
    END IF;

    RETURN _core_role IN ('owner', 'editor')
      AND private.inspect_has_active_establishment_role(
        _organisation_id, _establishment_id, ARRAY['manager']::text[]
      );
  END IF;

  IF _target_role = 'manager' THEN
    RETURN _core_role = 'owner';
  END IF;

  -- Active Inspect managers may offboard lower roles even during suspension,
  -- but only while their Core Owner/Editor membership remains valid.
  RETURN _core_role IN ('owner', 'editor')
    AND EXISTS (
      SELECT 1
      FROM public.inspect_establishment_memberships m
      WHERE m.inspect_organisation_id = _organisation_id
        AND m.establishment_id = _establishment_id
        AND m.user_id = _actor_id
        AND m.role = 'manager'
        AND m.valid_from <= clock_timestamp()
        AND (m.valid_until IS NULL OR m.valid_until > clock_timestamp())
    );
END;
$function$;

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
          OR private.inspect_can_read_establishment_history(
            inspect_establishment_memberships.inspect_organisation_id,
            inspect_establishment_memberships.establishment_id
          )
        )
    )
  );

COMMENT ON FUNCTION private.inspect_can_manage_establishment_membership(uuid, uuid, uuid, text, text) IS
  'Owner real gere a função Inspect manager; Owner/Editor recebem funções operacionais por atribuição válida; manager activo pode revogar funções inferiores durante suspensão; memberships Core legadas ou Viewer não concedem escrita.';


-- Inspect audit-template catalogue: only the real workspace Owner manages
-- organisation-level templates. Core Editor is not an editorial administrator.
CREATE OR REPLACE FUNCTION private.inspect_can_manage_audit_templates(_organisation_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.inspect_organisations io
      JOIN public.workspaces w ON w.id = io.workspace_id
      WHERE io.id = _organisation_id
        AND io.status = 'active'
        AND private.workspace_role_for_current_user(w.id) = 'owner'
        AND (
          EXISTS (
            SELECT 1 FROM public.workspace_modules wm
            WHERE wm.workspace_id = w.id
              AND wm.module_slug = 'inspect'
              AND wm.is_active = true
          )
          OR (
            w.modulo = 'inspect'
            AND NOT EXISTS (
              SELECT 1 FROM public.workspace_modules wm
              WHERE wm.workspace_id = w.id
                AND wm.module_slug = 'inspect'
            )
          )
        )
    );
$function$;

COMMENT ON FUNCTION private.inspect_can_manage_audit_templates(uuid) IS
  'Autoriza gestão organizacional de modelos apenas ao Owner real do workspace com módulo Inspect activo.';

-- Audit workspace management and execution no longer recognise Core admin.
CREATE OR REPLACE FUNCTION private.inspect_is_audit_workspace_manager(_audit_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.inspect_audits a
      JOIN public.inspect_organisations io ON io.id = a.inspect_organisation_id
      WHERE a.id = _audit_id
        AND private.workspace_role_for_current_user(io.workspace_id) = 'owner'
    );
$function$;

CREATE OR REPLACE FUNCTION private.inspect_has_active_audit_assignment(
  _audit_id uuid,
  _roles text[] DEFAULT NULL
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND private.inspect_is_audit_workspace_member(_audit_id)
    AND EXISTS (
      SELECT 1
      FROM public.inspect_audit_assignments aa
      JOIN public.inspect_audits a ON a.id = aa.audit_id
      JOIN public.inspect_organisations io ON io.id = a.inspect_organisation_id
      JOIN public.inspect_establishments e
        ON e.id = a.establishment_id
       AND e.inspect_organisation_id = a.inspect_organisation_id
      WHERE aa.audit_id = _audit_id
        AND aa.user_id = (SELECT auth.uid())
        AND aa.status = 'active'
        AND aa.valid_from <= now()
        AND (aa.valid_until IS NULL OR aa.valid_until > now())
        AND io.status = 'active'
        AND e.status = 'active'
        AND (
          aa.assignment_role = 'observer'
          OR private.workspace_role_for_current_user(io.workspace_id) IN ('owner', 'editor')
        )
        AND (_roles IS NULL OR aa.assignment_role = ANY(_roles))
    );
$function$;

CREATE OR REPLACE FUNCTION private.inspect_can_read_audit(_audit_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.inspect_is_audit_workspace_manager(_audit_id)
    OR private.inspect_has_active_audit_assignment(
      _audit_id, ARRAY['auditor', 'reviewer', 'observer']::text[]
    );
$function$;

-- Enforce the Core role at the assignment table boundary as well as in RPCs:
-- Viewer can only be an observer; legacy admin memberships are never eligible.
CREATE OR REPLACE FUNCTION private.inspect_guard_audit_assignment_core_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _workspace_id uuid;
  _core_role text;
BEGIN
  SELECT io.workspace_id
    INTO _workspace_id
  FROM public.inspect_audits a
  JOIN public.inspect_organisations io ON io.id = a.inspect_organisation_id
  WHERE a.id = NEW.audit_id
    AND a.inspect_organisation_id = NEW.inspect_organisation_id;

  IF _workspace_id IS NULL THEN
    RAISE EXCEPTION 'Auditoria ou organização inexistente'
      USING ERRCODE = '23503';
  END IF;

  SELECT CASE
    WHEN w.user_id = NEW.user_id THEN 'owner'
    WHEN wm.role IN ('editor', 'viewer') THEN wm.role
    ELSE NULL
  END
  INTO _core_role
  FROM public.workspaces w
  LEFT JOIN public.workspace_members wm
    ON wm.workspace_id = w.id
   AND wm.user_id = NEW.user_id
  WHERE w.id = _workspace_id;

  IF _core_role IS NULL THEN
    RAISE EXCEPTION 'O destinatário tem de ser Owner, Editor ou Viewer deste workspace'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.assignment_role IN ('auditor', 'reviewer')
    AND _core_role NOT IN ('owner', 'editor') THEN
    RAISE EXCEPTION 'O Core Viewer só pode receber a atribuição observer'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_guard_audit_assignment_core_role()
  FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS inspect_audit_assignment_core_role_guard
  ON public.inspect_audit_assignments;
CREATE TRIGGER inspect_audit_assignment_core_role_guard
  BEFORE INSERT OR UPDATE OF user_id, assignment_role, audit_id, inspect_organisation_id
  ON public.inspect_audit_assignments
  FOR EACH ROW
  EXECUTE FUNCTION private.inspect_guard_audit_assignment_core_role();

-- Only the real Owner may rename or change the status of the Inspect organisation.
DROP POLICY IF EXISTS inspect_organisations_update ON public.inspect_organisations;
CREATE POLICY inspect_organisations_update
  ON public.inspect_organisations
  FOR UPDATE TO authenticated
  USING (private.workspace_role_for_current_user(workspace_id) = 'owner')
  WITH CHECK (private.workspace_role_for_current_user(workspace_id) = 'owner');

-- Time-zone configuration remains available to the active Inspect manager,
-- but Core workspace authority is Owner-only (not the removed admin role).
CREATE OR REPLACE FUNCTION private.inspect_validate_establishment_timezone()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_workspace_id uuid;
BEGIN
  IF TG_OP = 'INSERT' AND NEW.time_zone IS NULL THEN
    RETURN NEW;
  END IF;

  IF auth.uid() IS NOT NULL THEN
    SELECT io.workspace_id
      INTO v_workspace_id
    FROM public.inspect_organisations io
    WHERE io.id = NEW.inspect_organisation_id;

    IF v_workspace_id IS NULL
       OR (
         private.workspace_role_for_current_user(v_workspace_id) IS DISTINCT FROM 'owner'
         AND NOT private.inspect_has_active_establishment_role(
           NEW.inspect_organisation_id,
           NEW.id,
           ARRAY['manager']::text[]
         )
       ) THEN
      RAISE EXCEPTION 'Só o Owner do workspace ou o gerente Inspect activo pode definir o fuso horário'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  IF NEW.time_zone IS NULL THEN
    RETURN NEW;
  END IF;

  IF length(btrim(NEW.time_zone)) = 0
     OR NOT EXISTS (
       SELECT 1 FROM pg_catalog.pg_timezone_names z
       WHERE z.name = NEW.time_zone
     ) THEN
    RAISE EXCEPTION 'Indique um fuso horário IANA válido (por exemplo Europe/Lisbon)'
      USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$function$;

-- Works action assignment: the Owner is handled by workspaces.user_id;
-- only an Editor may be selected from workspace_members.
CREATE OR REPLACE FUNCTION private.validar_responsavel_obras_acao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.responsavel_user_id IS NOT NULL
     AND NOT (
       EXISTS (
         SELECT 1 FROM public.workspaces w
         WHERE w.id = NEW.workspace_id
           AND w.user_id = NEW.responsavel_user_id
       )
       OR EXISTS (
         SELECT 1 FROM public.workspace_members wm
         WHERE wm.workspace_id = NEW.workspace_id
           AND wm.user_id = NEW.responsavel_user_id
           AND wm.role = 'editor'
       )
     )
  THEN
    RAISE EXCEPTION 'O responsável tem de ser o Owner ou um Editor deste workspace'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.estado = 'concluida' AND (TG_OP = 'INSERT' OR OLD.estado IS DISTINCT FROM 'concluida') THEN
    NEW.concluida_em := clock_timestamp();
  ELSIF NEW.estado <> 'concluida' THEN
    NEW.concluida_em := NULL;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.validar_responsavel_obras_acao()
  FROM PUBLIC, anon, authenticated;

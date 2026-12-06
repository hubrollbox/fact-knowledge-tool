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

-- Memberships may contain the Owner's internal row plus Editor and Viewer.
-- The trigger below reserves Owner exclusively for workspaces.user_id.
-- NOT VALID preserves legacy rows while enforcing the new rule on new/updated rows.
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

    IF _owner_id = OLD.user_id THEN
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


-- Resolve Owner from workspace ownership, never from a membership role.
-- Legacy admin and forged Owner membership rows resolve to no Core access.
CREATE OR REPLACE FUNCTION private.workspace_role_for_current_user(_ws uuid)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $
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
$;

-- Owner is derived from workspaces.user_id; memberships are Editor or Viewer.
-- Legacy 'admin' rows are retained for manual reconciliation but grant no access.

CREATE OR REPLACE FUNCTION private.workspace_can_read(_ws uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
  SELECT COALESCE(
    private.workspace_role_for_current_user(_ws) IN ('owner', 'editor', 'viewer'),
    false
  );
$$;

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

CREATE OR REPLACE FUNCTION public.workspace_can_read(_ws uuid, _uid uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$ SELECT private.workspace_can_read(_ws); $$;

CREATE OR REPLACE FUNCTION public.workspace_can_write(_ws uuid, _uid uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$ SELECT private.workspace_can_write(_ws); $$;

COMMENT ON FUNCTION private.workspace_can_read(uuid) IS
  'Permite leitura apenas a Owner, Editor ou Viewer do workspace. Memberships legadas admin não têm acesso.';
COMMENT ON FUNCTION private.workspace_can_write(uuid) IS
  'Permite escrita apenas ao Owner do workspace ou a um Editor. Memberships legadas admin e Viewer não escrevem.';

-- Inspect organisation-level audit templates belong to the workspace Owner.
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

-- Inspect manager bootstrap and revocation are reserved to the workspace Owner.
-- The active Inspect manager retains authority over lower operational roles.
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
SET search_path = ''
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
    OR _target_role NOT IN ('manager', 'haccp_responsible', 'staff', 'viewer') THEN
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
    IF NOT (
      EXISTS (
        SELECT 1 FROM public.workspaces w
        WHERE w.id = _workspace_id AND w.user_id = _target_user_id
      )
      OR EXISTS (
        SELECT 1 FROM public.workspace_members wm
        WHERE wm.workspace_id = _workspace_id
          AND wm.user_id = _target_user_id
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
                    WHERE wm.workspace_id = w.id AND wm.user_id = m.user_id
                  )
                )
            )
        );
    END IF;

    RETURN private.inspect_has_active_establishment_role(
      _organisation_id, _establishment_id, ARRAY['manager']::text[]
    );
  END IF;

  IF _target_role = 'manager' THEN
    RETURN COALESCE(_core_role = 'owner', false);
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.inspect_establishment_memberships m
    JOIN public.inspect_organisations io ON io.id = m.inspect_organisation_id
    JOIN public.workspaces w ON w.id = io.workspace_id
    WHERE m.inspect_organisation_id = _organisation_id
      AND m.establishment_id = _establishment_id
      AND m.user_id = _actor_id
      AND m.role = 'manager'
      AND m.valid_from <= clock_timestamp()
      AND (m.valid_until IS NULL OR m.valid_until > clock_timestamp())
      AND (
        w.user_id = _actor_id
        OR EXISTS (
          SELECT 1 FROM public.workspace_members wm
          WHERE wm.workspace_id = w.id AND wm.user_id = _actor_id
        )
      )
  );
END;
$function$;

REVOKE ALL ON FUNCTION private.workspace_can_read(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.workspace_can_write(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.inspect_can_manage_audit_templates(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.inspect_can_manage_establishment_membership(uuid, uuid, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.workspace_can_read(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.workspace_can_write(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_can_manage_audit_templates(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_can_manage_establishment_membership(uuid, uuid, uuid, text, text) TO authenticated;

DROP POLICY IF EXISTS inspect_establishment_memberships_select ON public.inspect_establishment_memberships;
CREATE POLICY inspect_establishment_memberships_select
  ON public.inspect_establishment_memberships
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.inspect_organisations io
      WHERE io.id = inspect_organisation_id
        AND (
          private.workspace_role_for_current_user(io.workspace_id) = 'owner'
          OR private.inspect_has_active_establishment_role(
            inspect_organisation_id, establishment_id, ARRAY['manager']::text[]
          )
        )
    )
  );

-- Vet had older per-table policies which granted write to 'admin' memberships.
-- Rebuild the five table policies through the shared Core helpers.
DO $$
DECLARE
  item record;
  policy_prefix text;
BEGIN
  FOR item IN
    SELECT * FROM (VALUES
      ('canil_animais', 'canil_animais'),
      ('canil_ninhadas', 'canil_ninhadas'),
      ('canil_cachorros', 'canil_cachorros'),
      ('canil_registos_clinicos', 'canil_clinico'),
      ('canil_reservas', 'canil_reservas')
    ) AS tables_to_secure(table_name, prefix)
  LOOP
    policy_prefix := item.prefix;
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', item.table_name);

    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', policy_prefix || '_select', item.table_name);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', policy_prefix || '_insert', item.table_name);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', policy_prefix || '_update', item.table_name);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', policy_prefix || '_delete', item.table_name);

    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (private.workspace_can_read(workspace_id))',
      policy_prefix || '_select', item.table_name
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (private.workspace_can_write(workspace_id))',
      policy_prefix || '_insert', item.table_name
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (private.workspace_can_write(workspace_id)) WITH CHECK (private.workspace_can_write(workspace_id))',
      policy_prefix || '_update', item.table_name
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING (private.workspace_can_write(workspace_id))',
      policy_prefix || '_delete', item.table_name
    );
  END LOOP;
END;
$$;

-- Works photo removal is a privileged Owner operation, never a workspace Admin role.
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
  v_role text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'É necessário iniciar sessão';
  END IF;
  IF p_motivo IS NULL OR length(btrim(p_motivo)) = 0 THEN
    RAISE EXCEPTION 'O motivo da remoção é obrigatório';
  END IF;
  IF length(btrim(p_motivo)) > 1000 THEN
    RAISE EXCEPTION 'O motivo da remoção não pode exceder 1000 caracteres';
  END IF;

  SELECT f.workspace_id, f.removed_at
    INTO v_workspace_id, v_removed_at
  FROM public.obras_fotos AS f
  WHERE f.id = p_foto_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Fotografia não encontrada';
  END IF;

  v_role := private.workspace_role_for_current_user(v_workspace_id);
  IF v_role IS DISTINCT FROM 'owner' THEN
    RAISE EXCEPTION 'Apenas o Owner do workspace pode remover uma fotografia'
      USING ERRCODE = '42501';
  END IF;
  IF v_removed_at IS NOT NULL THEN
    RAISE EXCEPTION 'A fotografia já foi marcada como removida';
  END IF;

  UPDATE public.obras_fotos
  SET removed_at = clock_timestamp(),
      removed_by = auth.uid(),
      removal_reason = btrim(p_motivo)
  WHERE id = p_foto_id;
  RETURN p_foto_id;
END;
$$;

-- Inspect portfolio updates are Owner-only; Editors retain only the fields
-- and operations granted through the module's explicit write policies.
DROP POLICY IF EXISTS inspect_organisations_update ON public.inspect_organisations;
CREATE POLICY inspect_organisations_update
  ON public.inspect_organisations
  FOR UPDATE TO authenticated
  USING (private.workspace_role_for_current_user(workspace_id) = 'owner')
  WITH CHECK (private.workspace_role_for_current_user(workspace_id) = 'owner');

-- Audit assignment management is an Owner capability. Editors can execute
-- audits only when separately assigned; Viewers can receive observer access.
CREATE OR REPLACE FUNCTION private.inspect_is_audit_workspace_member(_audit_id uuid)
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
        AND private.workspace_can_read(io.workspace_id)
    );
$function$;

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

REVOKE ALL ON FUNCTION private.inspect_is_audit_workspace_member(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.inspect_is_audit_workspace_manager(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.inspect_has_active_audit_assignment(uuid, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.inspect_is_audit_workspace_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_is_audit_workspace_manager(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_has_active_audit_assignment(uuid, text[]) TO authenticated;

-- An assignment can never grant a role to a legacy Core admin membership.
-- Observer is available to any valid workspace member; auditor/reviewer only
-- to Owner or Editor. Actor authority remains enforced by the assignment RPC.
CREATE OR REPLACE FUNCTION private.inspect_validate_audit_assignment_core_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _workspace_id uuid;
  _target_core_role text;
BEGIN
  SELECT io.workspace_id
    INTO _workspace_id
  FROM public.inspect_audits a
  JOIN public.inspect_organisations io ON io.id = a.inspect_organisation_id
  WHERE a.id = NEW.audit_id
    AND io.id = NEW.inspect_organisation_id;

  IF _workspace_id IS NULL THEN
    RAISE EXCEPTION 'Auditoria sem workspace válido' USING ERRCODE = '42501';
  END IF;

  SELECT CASE WHEN w.user_id = NEW.user_id THEN 'owner' ELSE wm.role END
    INTO _target_core_role
  FROM public.workspaces w
  LEFT JOIN public.workspace_members wm
    ON wm.workspace_id = w.id AND wm.user_id = NEW.user_id
  WHERE w.id = _workspace_id
    AND (w.user_id = NEW.user_id OR wm.user_id = NEW.user_id);

  IF _target_core_role IS NULL
    OR _target_core_role NOT IN ('owner', 'editor', 'viewer') THEN
    RAISE EXCEPTION 'O destinatário não tem um papel Core válido neste workspace'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.assignment_role IN ('auditor', 'reviewer')
    AND _target_core_role NOT IN ('owner', 'editor') THEN
    RAISE EXCEPTION 'Apenas Owner ou Editor podem receber atribuição de auditor ou revisor'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_validate_audit_assignment_core_role()
  FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS inspect_audit_assignments_validate_core_role
  ON public.inspect_audit_assignments;
CREATE TRIGGER inspect_audit_assignments_validate_core_role
  BEFORE INSERT OR UPDATE OF user_id, assignment_role
  ON public.inspect_audit_assignments
  FOR EACH ROW
  EXECUTE FUNCTION private.inspect_validate_audit_assignment_core_role();

-- Time-zone configuration remains available to the workspace Owner or the
-- active Inspect manager, never to a legacy Core admin membership.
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
      RAISE EXCEPTION 'Só o Owner do workspace ou o gerente Inspect pode definir o fuso horário'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  IF NEW.time_zone IS NULL THEN
    RETURN NEW;
  END IF;

  IF length(btrim(NEW.time_zone)) = 0
     OR NOT EXISTS (
       SELECT 1
       FROM pg_catalog.pg_timezone_names z
       WHERE z.name = NEW.time_zone
     ) THEN
    RAISE EXCEPTION 'Indique um fuso horário IANA válido (por exemplo Europe/Lisbon)'
      USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$function$;

-- An active Inspect manager may list Core members to assign Inspect-domain
-- functions. This grants no Core membership mutation rights.
DROP POLICY IF EXISTS workspace_members_select_authorized ON public.workspace_members;
CREATE POLICY workspace_members_select_authorized
  ON public.workspace_members
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR private.workspace_can_manage_members(workspace_id)
    OR EXISTS (
      SELECT 1
      FROM public.inspect_organisations io
      JOIN public.inspect_establishments e
        ON e.inspect_organisation_id = io.id
      WHERE io.workspace_id = workspace_members.workspace_id
        AND private.inspect_has_active_establishment_role(
          io.id, e.id, ARRAY['manager']::text[]
        )
    )
  );

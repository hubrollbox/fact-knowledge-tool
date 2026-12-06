-- Align active module authorization with the approved FKT Core model.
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
    RETURN _core_role = 'owner';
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

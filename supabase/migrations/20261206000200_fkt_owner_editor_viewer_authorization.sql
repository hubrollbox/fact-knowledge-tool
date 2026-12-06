-- Align active module authorization with the approved FKT Core model.
-- Owner is derived from workspaces.user_id; memberships are Editor or Viewer.
-- Legacy admin/forged-owner rows remain stored for review but confer no access.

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
  'Permite leitura apenas a Owner, Editor ou Viewer do workspace. Memberships legadas admin/owner atribuídas a terceiros não têm acesso.';
COMMENT ON FUNCTION private.workspace_can_write(uuid) IS
  'Permite escrita apenas ao Owner do workspace ou a um Editor. Viewer e memberships legadas não escrevem.';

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
-- The active Inspect manager may assign lower operational roles, but Core Viewer
-- can receive only the Inspect read-only role.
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
  _target_core_role text;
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
    SELECT CASE
      WHEN w.user_id = _target_user_id THEN 'owner'
      WHEN wm.role IN ('editor', 'viewer') THEN wm.role
      ELSE NULL
    END
      INTO _target_core_role
    FROM public.workspaces w
    LEFT JOIN public.workspace_members wm
      ON wm.workspace_id = w.id AND wm.user_id = _target_user_id
    WHERE w.id = _workspace_id
      AND (w.user_id = _target_user_id OR wm.user_id = _target_user_id);

    IF _target_core_role IS NULL THEN
      RETURN false;
    END IF;

    IF _target_role <> 'viewer'
      AND _target_core_role NOT IN ('owner', 'editor') THEN
      RETURN false;
    END IF;

    IF _target_role = 'manager' THEN
      RETURN COALESCE(_core_role = 'owner', false)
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
                      AND wm.role IN ('editor', 'viewer')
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
      AND private.workspace_can_write(w.id)
      AND (
        w.user_id = _actor_id
        OR EXISTS (
          SELECT 1 FROM public.workspace_members wm
          WHERE wm.workspace_id = w.id
            AND wm.user_id = _actor_id
            AND wm.role = 'editor'
        )
      )
  );
END;
$function$;

CREATE OR REPLACE FUNCTION private.inspect_has_active_establishment_role(
  _organisation_id uuid,
  _establishment_id uuid,
  _roles text[]
)
RETURNS boolean
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.inspect_establishment_memberships m
      JOIN public.inspect_organisations io ON io.id = m.inspect_organisation_id
      JOIN public.inspect_establishments e
        ON e.id = m.establishment_id
       AND e.inspect_organisation_id = m.inspect_organisation_id
      JOIN public.workspaces w ON w.id = io.workspace_id
      WHERE m.inspect_organisation_id = _organisation_id
        AND m.establishment_id = _establishment_id
        AND io.status = 'active'
        AND e.status = 'active'
        AND m.user_id = (SELECT auth.uid())
        AND (
          (m.role = 'viewer' AND private.workspace_can_read(w.id))
          OR (m.role <> 'viewer' AND private.workspace_can_write(w.id))
        )
        AND m.role = ANY (_roles)
        AND m.valid_from <= clock_timestamp()
        AND (m.valid_until IS NULL OR m.valid_until > clock_timestamp())
    );
$function$;

CREATE OR REPLACE FUNCTION private.inspect_can_read_establishment_history(
  _organisation_id uuid,
  _establishment_id uuid
)
RETURNS boolean
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.inspect_establishment_memberships m
      JOIN public.inspect_organisations io ON io.id = m.inspect_organisation_id
      JOIN public.inspect_establishments e
        ON e.id = m.establishment_id
       AND e.inspect_organisation_id = m.inspect_organisation_id
      JOIN public.workspaces w ON w.id = io.workspace_id
      WHERE m.inspect_organisation_id = _organisation_id
        AND m.establishment_id = _establishment_id
        AND m.user_id = (SELECT auth.uid())
        AND m.role IN ('manager', 'haccp_responsible', 'viewer')
        AND (
          (m.role = 'viewer' AND private.workspace_can_read(w.id))
          OR (m.role IN ('manager', 'haccp_responsible') AND private.workspace_can_write(w.id))
        )
        AND m.valid_from <= clock_timestamp()
        AND (m.valid_until IS NULL OR m.valid_until > clock_timestamp())
    );
$function$;

REVOKE ALL ON FUNCTION private.workspace_can_read(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.workspace_can_write(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.inspect_can_manage_audit_templates(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.inspect_can_manage_establishment_membership(uuid, uuid, uuid, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.inspect_has_active_establishment_role(uuid, uuid, text[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.inspect_can_read_establishment_history(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.workspace_can_read(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.workspace_can_write(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_can_manage_audit_templates(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_can_manage_establishment_membership(uuid, uuid, uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_has_active_establishment_role(uuid, uuid, text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_can_read_establishment_history(uuid, uuid) TO authenticated;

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

-- Inspect portfolio updates are Owner-only; Editors retain explicit module writes.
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
        AND (_roles IS NULL OR aa.assignment_role = ANY (_roles))
    );
$function$;

REVOKE ALL ON FUNCTION private.inspect_is_audit_workspace_member(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.inspect_is_audit_workspace_manager(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.inspect_has_active_audit_assignment(uuid, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.inspect_is_audit_workspace_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_is_audit_workspace_manager(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_has_active_audit_assignment(uuid, text[]) TO authenticated;

-- An assignment can never grant a role to a legacy Core admin/forged Owner.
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

  SELECT CASE
    WHEN w.user_id = NEW.user_id THEN 'owner'
    WHEN wm.role IN ('editor', 'viewer') THEN wm.role
    ELSE NULL
  END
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
-- active Inspect manager, never to legacy Core admin or Core Viewer.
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

-- Vet legacy policies granted write to 'admin' memberships. Rebuild all five
-- table policies through the shared Core helpers.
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


-- Works responsibility validation: Owner is resolved from workspaces.user_id;
-- only Editor memberships can be assigned. Legacy admin/forged Owner rows fail.
CREATE OR REPLACE FUNCTION private.validar_obras_actividade()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.obras o
    WHERE o.id = NEW.obra_id AND o.workspace_id = NEW.workspace_id
  ) THEN
    RAISE EXCEPTION 'A actividade tem de pertencer à obra e ao espaço de trabalho indicados'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.responsavel_user_id IS NOT NULL AND NOT (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = NEW.workspace_id AND w.user_id = NEW.responsavel_user_id
    )
    OR EXISTS (
      SELECT 1 FROM public.workspace_members wm
      WHERE wm.workspace_id = NEW.workspace_id
        AND wm.user_id = NEW.responsavel_user_id
        AND wm.role = 'editor'
    )
  ) THEN
    RAISE EXCEPTION 'O responsável tem de ser o Owner ou um Editor deste workspace'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.acao_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.obras_acoes a
    WHERE a.id = NEW.acao_id AND a.obra_id = NEW.obra_id
      AND a.workspace_id = NEW.workspace_id
  ) THEN
    RAISE EXCEPTION 'A tarefa associada não pertence à mesma obra e espaço de trabalho'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.ocorrencia_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.obras_ocorrencias o
    WHERE o.id = NEW.ocorrencia_id AND o.obra_id = NEW.obra_id
      AND o.workspace_id = NEW.workspace_id
  ) THEN
    RAISE EXCEPTION 'A ocorrência associada não pertence à mesma obra e espaço de trabalho'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.estado IN ('em_curso', 'concluida') AND EXISTS (
    SELECT 1
    FROM public.obras_actividades_dependencias d
    JOIN public.obras_actividades p
      ON p.id = d.depende_de_id AND p.workspace_id = d.workspace_id AND p.obra_id = d.obra_id
    WHERE d.actividade_id = NEW.id AND d.workspace_id = NEW.workspace_id
      AND d.obra_id = NEW.obra_id AND p.estado <> 'concluida'
  ) THEN
    RAISE EXCEPTION 'Não é possível iniciar ou concluir a actividade enquanto existirem dependências por concluir'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.estado <> 'concluida' AND EXISTS (
    SELECT 1
    FROM public.obras_actividades_dependencias d
    JOIN public.obras_actividades dependent
      ON dependent.id = d.actividade_id AND dependent.workspace_id = d.workspace_id
     AND dependent.obra_id = d.obra_id
    WHERE d.depende_de_id = NEW.id AND d.workspace_id = NEW.workspace_id
      AND d.obra_id = NEW.obra_id AND dependent.estado IN ('em_curso', 'concluida')
  ) THEN
    RAISE EXCEPTION 'Não é possível reabrir uma actividade enquanto existirem actividades dependentes em curso ou concluídas'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION private.validar_responsavel_obras_acao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.responsavel_user_id IS NOT NULL AND NOT (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = NEW.workspace_id AND w.user_id = NEW.responsavel_user_id
    )
    OR EXISTS (
      SELECT 1 FROM public.workspace_members wm
      WHERE wm.workspace_id = NEW.workspace_id
        AND wm.user_id = NEW.responsavel_user_id
        AND wm.role = 'editor'
    )
  ) THEN
    RAISE EXCEPTION 'O responsável tem de ser o Owner ou um Editor deste workspace'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.estado = 'concluida'
     AND (TG_OP = 'INSERT' OR OLD.estado IS DISTINCT FROM 'concluida') THEN
    NEW.concluida_em := clock_timestamp();
  ELSIF NEW.estado <> 'concluida' THEN
    NEW.concluida_em := NULL;
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION private.notificar_comentario_obras_acao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  assignee uuid;
BEGIN
  SELECT a.responsavel_user_id INTO assignee
  FROM public.obras_acoes a
  WHERE a.id = NEW.acao_id
    AND a.workspace_id = NEW.workspace_id
    AND (
      EXISTS (
        SELECT 1 FROM public.workspaces w
        WHERE w.id = a.workspace_id AND w.user_id = a.responsavel_user_id
      )
      OR EXISTS (
        SELECT 1 FROM public.workspace_members wm
        WHERE wm.workspace_id = a.workspace_id
          AND wm.user_id = a.responsavel_user_id
          AND wm.role = 'editor'
      )
    );

  IF assignee IS NOT NULL AND assignee <> NEW.autor_id THEN
    INSERT INTO public.alertas (
      workspace_id, user_id, modulo, tipo, titulo, descricao,
      data_alerta, referencia_id, referencia_tipo
    ) VALUES (
      NEW.workspace_id, assignee, 'obras', 'acao_comentario',
      'Novo comentário numa acção', 'Foi adicionado um comentário a uma acção.',
      CURRENT_DATE, NEW.acao_id, 'obras_acoes'
    )
    ON CONFLICT (workspace_id, user_id, referencia_id, referencia_tipo, tipo, data_alerta)
      WHERE modulo = 'obras'
        AND user_id IS NOT NULL
        AND referencia_id IS NOT NULL
        AND referencia_tipo = 'obras_acoes'
    DO NOTHING;
  END IF;

  RETURN NEW;
END;
$function$;

-- Server-only attachment RPC: the supplied actor must be the real Owner or
-- an Editor. A legacy admin or forged Owner membership is never sufficient.
CREATE OR REPLACE FUNCTION public.create_obras_acao_anexo(
  _acao_id uuid,
  _documento_id uuid,
  _versao_id uuid,
  _storage_path text,
  _nome_ficheiro text,
  _mime_type text,
  _tamanho_bytes bigint,
  _actor_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $rpc$
DECLARE
  v_workspace_id uuid;
  v_obra_id uuid;
  v_anexo_id uuid;
  v_folders text[];
BEGIN
  IF _actor_id IS NULL OR _acao_id IS NULL OR _documento_id IS NULL OR _versao_id IS NULL THEN
    RAISE EXCEPTION 'Identificadores do anexo inválidos';
  END IF;

  IF _nome_ficheiro IS NULL OR length(btrim(_nome_ficheiro)) NOT BETWEEN 1 AND 255 THEN
    RAISE EXCEPTION 'Nome de ficheiro inválido';
  END IF;

  IF _mime_type IS NULL OR _mime_type NOT IN (
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain',
    'image/jpeg',
    'image/png'
  ) THEN
    RAISE EXCEPTION 'Formato de ficheiro não permitido';
  END IF;

  IF _tamanho_bytes IS NULL OR _tamanho_bytes NOT BETWEEN 1 AND 26214400 THEN
    RAISE EXCEPTION 'O ficheiro excede o limite permitido ou está vazio';
  END IF;

  SELECT a.workspace_id, a.obra_id
    INTO v_workspace_id, v_obra_id
  FROM public.obras_acoes a
  WHERE a.id = _acao_id
  FOR KEY SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Acção não encontrada';
  END IF;

  IF NOT (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = v_workspace_id AND w.user_id = _actor_id
    )
    OR EXISTS (
      SELECT 1 FROM public.workspace_members wm
      WHERE wm.workspace_id = v_workspace_id
        AND wm.user_id = _actor_id
        AND wm.role = 'editor'
    )
  ) THEN
    RAISE EXCEPTION 'Sem permissões para anexar ficheiros a esta acção'
      USING ERRCODE = '42501';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', _actor_id::text, true);

  IF _storage_path IS NULL OR length(_storage_path) > 1024 THEN
    RAISE EXCEPTION 'Caminho do ficheiro inválido';
  END IF;

  v_folders := storage.foldername(_storage_path);
  IF cardinality(v_folders) <> 4
     OR v_folders[1] IS DISTINCT FROM v_workspace_id::text
     OR v_folders[2] IS DISTINCT FROM v_obra_id::text
     OR v_folders[3] IS DISTINCT FROM _documento_id::text
     OR v_folders[4] IS DISTINCT FROM _versao_id::text THEN
    RAISE EXCEPTION 'O ficheiro não pertence à obra e à acção indicadas';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM storage.objects o
    WHERE o.bucket_id = 'obras-acoes-anexos'
      AND o.name = _storage_path
      AND o.metadata->>'mimetype' = _mime_type
      AND (o.metadata->>'size')::bigint = _tamanho_bytes
  ) THEN
    RAISE EXCEPTION 'O ficheiro validado não existe no arquivo de anexos';
  END IF;

  INSERT INTO public.obras_documentos (
    id, workspace_id, obra_id, titulo, categoria,
    entidade_origem, identificador, notas, created_by
  ) VALUES (
    _documento_id, v_workspace_id, v_obra_id,
    'Anexo: ' || _nome_ficheiro, 'outro',
    'FKT Works', _acao_id::text,
    'Ficheiro anexado a uma acção.', _actor_id
  );

  INSERT INTO public.obras_documento_versoes (
    id, documento_id, workspace_id, obra_id, numero_versao,
    storage_path, nome_ficheiro, mime_type, tamanho_bytes, uploaded_by
  ) VALUES (
    _versao_id, _documento_id, v_workspace_id, v_obra_id, 1,
    _storage_path, _nome_ficheiro, _mime_type, _tamanho_bytes, _actor_id
  );

  INSERT INTO public.obras_acoes_anexos (
    acao_id, documento_versao_id, workspace_id, obra_id, criado_por
  ) VALUES (
    _acao_id, _versao_id, v_workspace_id, v_obra_id, _actor_id
  )
  RETURNING id INTO v_anexo_id;

  RETURN v_anexo_id;
END;
$rpc$;

REVOKE ALL ON FUNCTION public.create_obras_acao_anexo(uuid, uuid, uuid, text, text, text, bigint, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_obras_acao_anexo(uuid, uuid, uuid, text, text, text, bigint, uuid)
  TO service_role;

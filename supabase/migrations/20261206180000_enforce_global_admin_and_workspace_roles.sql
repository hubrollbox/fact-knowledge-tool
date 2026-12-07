-- Deployment and recovery contract:
-- - The explicit transaction ensures any failed precondition aborts the whole
--   migration without partial reconciliation.
-- - Legacy admin and forged-owner memberships remain stored and confer no access.
-- - Existing Global Admin memberships remain stored but never confer workspace access.
-- - Post-deployment defects require a corrective forward migration. Recovery of
--   the singleton Global Admin identity uses the DBA-only break-glass procedure below.

BEGIN;

-- Enforce the FKT Core identity model at the database boundary.
-- Owner remains an internal workspace_members row because existing composite
-- foreign keys and module workflows depend on it. Owners cannot assign that role.
-- Legacy admin and forged Owner rows are retained but grant no Core access.

-- The platform has exactly one Global Administrator. A constant-expression
-- unique index enforces a maximum of one row while retaining the existing row.
CREATE UNIQUE INDEX IF NOT EXISTS fkt_global_admins_singleton_idx
  ON public.fkt_global_admins ((true));

-- Preserve the provisioned singleton. The unique index caps the table at one;
-- this trigger prevents deletion of the last row or changing its identity.
CREATE OR REPLACE FUNCTION private.protect_fkt_global_admin_singleton()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF (SELECT count(*) FROM public.fkt_global_admins) <= 1 THEN
      RAISE EXCEPTION 'A plataforma tem de manter um Administrador Global';
    END IF;
    RETURN OLD;
  END IF;

  IF OLD.user_id IS DISTINCT FROM NEW.user_id THEN
    RAISE EXCEPTION 'A identidade do Administrador Global não pode ser alterada por UPDATE';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.protect_fkt_global_admin_singleton() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS protect_fkt_global_admin_singleton ON public.fkt_global_admins;
CREATE TRIGGER protect_fkt_global_admin_singleton
BEFORE DELETE OR UPDATE OF user_id ON public.fkt_global_admins
FOR EACH ROW
EXECUTE FUNCTION private.protect_fkt_global_admin_singleton();

-- Break-glass recovery is DBA-only, never an application RPC:
-- connect as the database owner, BEGIN; disable this trigger; update the
-- singleton user_id to a verified auth.users.id; re-enable the trigger; COMMIT.
-- Keep the unique index enabled throughout so a second Global Admin cannot exist.

-- Existing Global Administrator memberships are preserved. The dependency checks
-- below ensure there are no active operational assignments to reconcile manually.

-- Core role resolution: Owner derives only from workspaces.user_id; legacy admin,
-- forged Owner and Global Administrator memberships resolve to no Core role.
CREATE OR REPLACE FUNCTION private.workspace_role_for_user(_ws uuid, _uid uuid)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
  SELECT CASE
    WHEN _uid IS NULL OR EXISTS (
      SELECT 1 FROM public.fkt_global_admins ga WHERE ga.user_id = _uid
    ) THEN NULL
    WHEN EXISTS (
      SELECT 1 FROM public.workspaces w WHERE w.id = _ws AND w.user_id = _uid
    ) THEN 'owner'
    ELSE (
      SELECT CASE WHEN wm.role IN ('editor', 'viewer') THEN wm.role ELSE NULL END
      FROM public.workspace_members wm
      WHERE wm.workspace_id = _ws AND wm.user_id = _uid
      LIMIT 1
    )
  END;
$function$;

REVOKE ALL ON FUNCTION private.workspace_role_for_user(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.workspace_role_for_user(uuid, uuid) TO service_role;

CREATE OR REPLACE FUNCTION private.workspace_role_for_current_user(_ws uuid)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
  SELECT private.workspace_role_for_user(_ws, (SELECT auth.uid()));
$function$;

REVOKE ALL ON FUNCTION private.workspace_role_for_current_user(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.workspace_role_for_current_user(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION private.workspace_is_owner(_ws uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT COALESCE(private.workspace_role_for_current_user(_ws) = 'owner', false);
$function$;

CREATE OR REPLACE FUNCTION public.workspace_is_owner(_ws uuid, _uid uuid)
RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF _uid IS NULL OR _uid IS DISTINCT FROM (SELECT auth.uid()) THEN
    RETURN false;
  END IF;
  RETURN COALESCE(private.workspace_role_for_user(_ws, _uid) = 'owner', false);
END;
$function$;

REVOKE ALL ON FUNCTION public.workspace_is_owner(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.workspace_is_owner(uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.workspace_can_manage_members(_ws uuid, _uid uuid)
RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF _uid IS NULL OR _uid IS DISTINCT FROM (SELECT auth.uid()) THEN
    RETURN false;
  END IF;
  RETURN COALESCE(private.workspace_role_for_user(_ws, _uid) = 'owner', false);
END;
$function$;

REVOKE ALL ON FUNCTION public.workspace_can_manage_members(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.workspace_can_manage_members(uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION private.workspace_owner_id(_ws uuid)
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT w.user_id
  FROM public.workspaces w
  WHERE w.id = _ws
    AND private.workspace_role_for_current_user(_ws) IS NOT NULL;
$function$;

CREATE OR REPLACE FUNCTION public.workspace_owner_id(_ws uuid)
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.workspace_owner_id(_ws);
$function$;

REVOKE ALL ON FUNCTION public.workspace_owner_id(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.workspace_owner_id(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION private.workspace_can_write(_ws uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
  SELECT COALESCE(
    private.workspace_role_for_current_user(_ws) IN ('owner', 'editor'),
    false
  );
$function$;

CREATE OR REPLACE FUNCTION private.workspace_can_manage_members(_ws uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT COALESCE(private.workspace_role_for_current_user(_ws) = 'owner', false);
$function$;

CREATE OR REPLACE FUNCTION private.workspace_member_is_visible(_ws uuid, _target_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF private.workspace_role_for_current_user(_ws) IS NULL THEN
    RETURN false;
  END IF;

  IF private.workspace_can_manage_members(_ws) THEN
    RETURN true;
  END IF;

  IF private.workspace_role_for_user(_ws, _target_user_id) = 'owner' THEN
    RETURN true;
  END IF;

  IF _target_user_id = (SELECT auth.uid()) THEN
    RETURN private.workspace_role_for_user(_ws, _target_user_id) IS NOT NULL;
  END IF;

  IF private.workspace_role_for_current_user(_ws) IS DISTINCT FROM 'editor' THEN
    RETURN false;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.inspect_organisations io
    JOIN public.inspect_establishments e
      ON e.inspect_organisation_id = io.id
    WHERE io.workspace_id = _ws
      AND private.inspect_has_active_establishment_role(
        io.id, e.id, ARRAY['manager']::text[]
      )
      AND private.workspace_role_for_user(_ws, _target_user_id) IS NOT NULL
  );
END;
$function$;

REVOKE ALL ON FUNCTION private.workspace_member_is_visible(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.workspace_member_is_visible(uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.workspace_role_for_user(_ws uuid, _uid uuid)
RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF _uid IS NULL OR _uid IS DISTINCT FROM (SELECT auth.uid()) THEN
    RETURN NULL;
  END IF;
  RETURN private.workspace_role_for_user(_ws, _uid);
END;
$function$;

CREATE OR REPLACE FUNCTION public.workspace_can_read(_ws uuid, _uid uuid)
RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF _uid IS NULL OR _uid IS DISTINCT FROM (SELECT auth.uid()) THEN
    RETURN false;
  END IF;
  RETURN private.workspace_role_for_user(_ws, _uid) IS NOT NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.workspace_can_write(_ws uuid, _uid uuid)
RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF _uid IS NULL OR _uid IS DISTINCT FROM (SELECT auth.uid()) THEN
    RETURN false;
  END IF;
  RETURN COALESCE(
    private.workspace_role_for_user(_ws, _uid) IN ('owner', 'editor'),
    false
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.workspace_role_for_user(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.workspace_role_for_user(uuid, uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.workspace_can_read(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.workspace_can_read(uuid, uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.workspace_can_write(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.workspace_can_write(uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.list_workspace_core_members(_ws uuid)
RETURNS TABLE(user_id uuid, role text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor_role text;
BEGIN
  _actor_role := private.workspace_role_for_current_user(_ws);
  IF _actor_role IS NULL THEN
    RAISE EXCEPTION 'Sem acesso ao workspace' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  WITH candidates AS (
    SELECT w.user_id, private.workspace_role_for_user(_ws, w.user_id) AS core_role
    FROM public.workspaces w
    WHERE w.id = _ws
    UNION
    SELECT wm.user_id, private.workspace_role_for_user(_ws, wm.user_id) AS core_role
    FROM public.workspace_members wm
    WHERE wm.workspace_id = _ws
  )
  SELECT c.user_id, c.core_role
  FROM candidates c
  WHERE c.core_role IN ('owner', 'editor', 'viewer')
    AND private.workspace_member_is_visible(_ws, c.user_id)
  ORDER BY CASE c.core_role WHEN 'owner' THEN 0 WHEN 'editor' THEN 1 ELSE 2 END, c.user_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.list_workspace_core_members(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_workspace_core_members(uuid) TO authenticated;

-- Legacy admin and forged Owner memberships remain stored for reconciliation,
-- but neither role resolves to a Core role. New admin memberships remain blocked.
-- Keep legacy rows intact. The resolver above denies all Core access to legacy
-- admin and forged Owner rows; this constraint prevents creating new admin rows.
ALTER TABLE public.workspace_members
  DROP CONSTRAINT IF EXISTS workspace_members_role_check;
ALTER TABLE public.workspace_members
  ADD CONSTRAINT workspace_members_role_check
  CHECK (role IN ('owner', 'editor', 'viewer')) NOT VALID;

-- Owner is derived from workspaces.user_id, never assigned by another member.
-- Keep the synchronized owner membership row valid for existing composite FKs.
CREATE OR REPLACE FUNCTION private.enforce_workspace_member_role_model()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _owner_id uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    -- ON DELETE CASCADE from workspaces must remove every membership row.
    IF NOT EXISTS (
      SELECT 1 FROM public.workspaces w WHERE w.id = OLD.workspace_id
    ) THEN
      RETURN OLD;
    END IF;

    SELECT w.user_id INTO _owner_id
    FROM public.workspaces w
    WHERE w.id = OLD.workspace_id;

    IF (
      EXISTS (SELECT 1 FROM public.fkt_global_admins ga WHERE ga.user_id = OLD.user_id)
      OR OLD.role = 'admin'
      OR (OLD.role = 'owner' AND OLD.user_id IS DISTINCT FROM _owner_id)
    ) AND COALESCE(auth.role(), 'postgres') <> 'postgres' THEN
      RAISE EXCEPTION 'Membership legada preservada; a remoção exige procedimento DBA';
    END IF;

    IF OLD.role = 'owner' AND OLD.user_id IS NOT DISTINCT FROM _owner_id THEN
      RAISE EXCEPTION 'A membership Owner só pode terminar com a transferência ou eliminação do workspace';
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    SELECT w.user_id INTO _owner_id
    FROM public.workspaces w
    WHERE w.id = OLD.workspace_id;

    IF (
      EXISTS (SELECT 1 FROM public.fkt_global_admins ga WHERE ga.user_id = OLD.user_id)
      OR OLD.role = 'admin'
      OR (OLD.role = 'owner' AND OLD.user_id IS DISTINCT FROM _owner_id AND NEW.role <> 'viewer')
    ) AND COALESCE(auth.role(), 'postgres') <> 'postgres' THEN
      RAISE EXCEPTION 'Membership legada preservada; a alteração exige procedimento DBA';
    END IF;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.fkt_global_admins ga
    WHERE ga.user_id = NEW.user_id
  ) THEN
    RAISE EXCEPTION 'O Administrador Global não pode receber novas memberships de workspace';
  END IF;

  SELECT w.user_id INTO _owner_id
  FROM public.workspaces w
  WHERE w.id = NEW.workspace_id;

  IF _owner_id IS NULL THEN
    RAISE EXCEPTION 'Workspace inexistente';
  END IF;

  IF NEW.role = 'owner' AND NEW.user_id IS DISTINCT FROM _owner_id THEN
    RAISE EXCEPTION 'O papel Owner pertence exclusivamente ao titular do workspace';
  END IF;

  IF NEW.user_id = _owner_id AND NEW.role <> 'owner' THEN
    RAISE EXCEPTION 'O titular do workspace tem de manter o papel Owner';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.enforce_workspace_member_role_model() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_workspace_member_role_model ON public.workspace_members;
CREATE TRIGGER enforce_workspace_member_role_model
BEFORE INSERT OR UPDATE OF workspace_id, user_id, role OR DELETE ON public.workspace_members
FOR EACH ROW
EXECUTE FUNCTION private.enforce_workspace_member_role_model();

-- Reconcile operational assignments, but do not delete or archive memberships.
-- Reconcile the Global Administrator out of customer workspaces. Abort rather
-- than cascade or invalidate any live business responsibility.
DO $reconcile_global_admin$
BEGIN
  IF EXISTS (SELECT 1 FROM public.workspaces w JOIN public.fkt_global_admins ga ON ga.user_id=w.user_id) THEN
    RAISE EXCEPTION 'O Administrador Global é titular de um workspace; reconciliação manual necessária';
  END IF;
  IF EXISTS (SELECT 1 FROM public.obras_orcamento_aprovadores a JOIN public.fkt_global_admins ga ON ga.user_id=a.user_id) THEN
    RAISE EXCEPTION 'O Administrador Global está designado como aprovador Works; reconciliação manual necessária';
  END IF;
  IF EXISTS (SELECT 1 FROM public.obras_perfis_profissionais p JOIN public.fkt_global_admins ga ON ga.user_id=p.user_id) THEN
    RAISE EXCEPTION 'O Administrador Global tem perfil profissional Works; reconciliação manual necessária';
  END IF;
  IF EXISTS (SELECT 1 FROM public.inspect_establishment_memberships m JOIN public.fkt_global_admins ga ON ga.user_id=m.user_id WHERE m.valid_until IS NULL OR m.valid_until > now()) THEN
    RAISE EXCEPTION 'O Administrador Global tem função Inspect activa; reconciliação manual necessária';
  END IF;
  IF EXISTS (SELECT 1 FROM public.inspect_audit_assignments a JOIN public.fkt_global_admins ga ON ga.user_id=a.user_id WHERE a.status='active' AND (a.valid_until IS NULL OR a.valid_until > now())) THEN
    RAISE EXCEPTION 'O Administrador Global tem atribuição de auditoria Inspect activa; reconciliação manual necessária';
  END IF;
  IF EXISTS (SELECT 1 FROM public.inspect_access_grants g JOIN public.fkt_global_admins ga ON ga.user_id=g.user_id WHERE g.status='active' AND g.revoked_at IS NULL AND (g.expires_at IS NULL OR g.expires_at>now())) THEN
    RAISE EXCEPTION 'O Administrador Global tem concessão de acesso Inspect activa; reconciliação manual necessária';
  END IF;
  IF EXISTS (SELECT 1 FROM public.inspect_cleaning_assignments a JOIN public.fkt_global_admins ga ON ga.user_id=a.user_id WHERE a.valid_until IS NULL OR a.valid_until>now()) THEN
    RAISE EXCEPTION 'O Administrador Global tem tarefas de limpeza Inspect activas; reconciliação manual necessária';
  END IF;
  IF EXISTS (SELECT 1 FROM public.inspect_monitoring_assignments a JOIN public.fkt_global_admins ga ON ga.user_id=a.user_id WHERE a.valid_until IS NULL OR a.valid_until>now()) THEN
    RAISE EXCEPTION 'O Administrador Global tem atribuições de monitorização Inspect activas; reconciliação manual necessária';
  END IF;
  IF EXISTS (SELECT 1 FROM public.inspect_nonconformity_actions a JOIN public.fkt_global_admins ga ON ga.user_id=a.responsible_user_id) THEN
    RAISE EXCEPTION 'O Administrador Global está associado a acções Inspect; reconciliação manual necessária';
  END IF;
  IF EXISTS (SELECT 1 FROM public.obras_acoes a JOIN public.fkt_global_admins ga ON ga.user_id=a.responsavel_user_id WHERE a.estado NOT IN ('concluida','cancelada')) THEN
    RAISE EXCEPTION 'O Administrador Global tem acções Works activas; reconciliação manual necessária';
  END IF;
  IF EXISTS (SELECT 1 FROM public.obras_actividades a JOIN public.fkt_global_admins ga ON ga.user_id=a.responsavel_user_id WHERE a.estado NOT IN ('concluida','cancelada')) THEN
    RAISE EXCEPTION 'O Administrador Global tem actividades Works activas; reconciliação manual necessária';
  END IF;
END $reconcile_global_admin$;

-- Legacy workspace memberships are deliberately left in place. The role resolvers
-- return NULL for the Global Administrator, legacy admin and forged Owner rows.
-- Remove stale workspace selection pointers for the platform administrator.
DELETE FROM public.user_workspace_preferences p
USING public.fkt_global_admins ga
WHERE p.user_id = ga.user_id;

-- Inspect assignments use the same canonical Core resolver as RLS and other modules.
DO $reconcile_inspect_assignee$
DECLARE
  original_definition text;
  definition text;
BEGIN
  original_definition := pg_get_functiondef(
    'private.inspect_assign_audit_role(uuid,uuid,text,timestamptz,timestamptz,text)'::regprocedure
  );
  IF position('private.workspace_role_for_user(_workspace_id, _user_id)' IN original_definition) = 0 THEN
    definition := regexp_replace(
      original_definition,
      'SELECT CASE WHEN w[.]user_id[[:space:]]*=[[:space:]]*_user_id THEN ''owner''( WHEN wm[.]role = ''admin'' THEN ''viewer'')? ELSE wm[.]role END',
      'SELECT private.workspace_role_for_user(_workspace_id, _user_id)'
    );
    IF definition = original_definition THEN
      RAISE EXCEPTION 'Não foi possível alinhar a atribuição Inspect com o resolvedor Core';
    END IF;
    EXECUTE definition;
  END IF;
END $reconcile_inspect_assignee$;


-- Owners can inspect all historical rows; other members see only valid roles.
-- Active Inspect Managers can see all valid Core members for Inspect assignment.
DROP POLICY IF EXISTS workspace_members_select_authorized ON public.workspace_members;
CREATE POLICY workspace_members_select_authorized
  ON public.workspace_members
  FOR SELECT TO authenticated
  USING (
    private.workspace_can_read(workspace_id)
    AND private.workspace_member_is_visible(workspace_id, user_id)
  );

-- Remove the legacy workspace-admin privilege from direct RLS membership checks.
-- Recreate only policies whose expressions explicitly contain the legacy role.
DO $$
DECLARE
  p record;
  using_expr text;
  check_expr text;
  role_list text;
  policy_mode text;
BEGIN
  FOR p IN
    SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
    FROM pg_policies
    WHERE schemaname IN ('public', 'storage')
      AND (
        (
          (
            position('workspace_members' in lower(coalesce(qual, ''))) > 0
            OR position('workspace_role_for_current_user' in lower(coalesce(qual, ''))) > 0
          )
          AND position('''admin''' in coalesce(qual, '')) > 0
        )
        OR (
          (
            position('workspace_members' in lower(coalesce(with_check, ''))) > 0
            OR position('workspace_role_for_current_user' in lower(coalesce(with_check, ''))) > 0
          )
          AND position('''admin''' in coalesce(with_check, '')) > 0
        )
      )
  LOOP
    using_expr := CASE WHEN p.qual IS NULL THEN NULL
      ELSE replace(p.qual, '''admin''', '''__legacy_admin_disabled__''') END;
    check_expr := CASE WHEN p.with_check IS NULL THEN NULL
      ELSE replace(p.with_check, '''admin''', '''__legacy_admin_disabled__''') END;
    SELECT string_agg(quote_ident(role_name), ', ')
      INTO role_list FROM unnest(p.roles) AS role_names(role_name);
    policy_mode := CASE WHEN p.permissive = 'PERMISSIVE' THEN 'PERMISSIVE' ELSE 'RESTRICTIVE' END;

    EXECUTE format('DROP POLICY %I ON %I.%I', p.policyname, p.schemaname, p.tablename);
    EXECUTE format(
      'CREATE POLICY %I ON %I.%I AS %s FOR %s TO %s%s%s',
      p.policyname, p.schemaname, p.tablename, policy_mode, p.cmd, role_list,
      CASE WHEN using_expr IS NOT NULL THEN format(' USING (%s)', using_expr) ELSE '' END,
      CASE WHEN check_expr IS NOT NULL THEN format(' WITH CHECK (%s)', check_expr) ELSE '' END
    );
  END LOOP;
END $$;

-- Older Works RPCs and triggers inspect workspace_members directly instead
-- of using the central role resolver. Neutralise their legacy admin literals too.
CREATE OR REPLACE FUNCTION public.obras_can_write(_ws uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.workspace_can_write(_ws);
$function$;
REVOKE ALL ON FUNCTION public.obras_can_write(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.obras_can_write(uuid) TO authenticated;

DO $$
DECLARE
  _signature regprocedure;
  _definition text;
BEGIN
  FOREACH _signature IN ARRAY ARRAY[
    'private.validar_responsavel_obras_acao()'::regprocedure,
    'private.notificar_comentario_obras_acao()'::regprocedure,
    'private.validar_obras_actividade()'::regprocedure,
    'private.obras_remover_foto_privileged(uuid,text)'::regprocedure,
    'private.inspect_can_manage_audit_templates(uuid)'::regprocedure,
    'private.inspect_can_manage_establishment_membership(uuid,uuid,uuid,text,text)'::regprocedure,
    'private.inspect_has_active_audit_assignment(uuid,text[])'::regprocedure,
    'private.inspect_is_audit_workspace_manager(uuid)'::regprocedure,
    'private.inspect_validate_establishment_timezone()'::regprocedure,
    'public.create_obras_acao_anexo(uuid,uuid,uuid,text,text,text,bigint,uuid)'::regprocedure
  ]
  LOOP
    _definition := pg_get_functiondef(_signature);
    _definition := replace(_definition, '''admin''', '''__legacy_admin_disabled__''');
    _definition := replace(
      _definition,
      'Apenas Owner ou Admin podem remover uma fotografia',
      'Apenas o Owner pode remover uma fotografia'
    );
    _definition := replace(
      _definition,
      'Só o proprietário, administrador ou gerente pode definir o fuso horário',
      'Só o proprietário ou gerente pode definir o fuso horário'
    );
    EXECUTE _definition;
  END LOOP;
END $$;

-- Promotion/demotion of Global Administrators is deliberately not exposed
-- through authenticated RPCs. The sole account is provisioned out-of-band.
DROP FUNCTION IF EXISTS public.fkt_global_admin_add(text, text);
DROP FUNCTION IF EXISTS public.fkt_global_admin_remove(text, text);
DROP FUNCTION IF EXISTS private.fkt_global_admin_add(text, text);
DROP FUNCTION IF EXISTS private.fkt_global_admin_remove(text, text);


-- Server-side Works assignment checks must use the canonical Core resolver.
CREATE OR REPLACE FUNCTION private.validar_responsavel_obras_acao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.responsavel_user_id IS NOT NULL
     AND NOT COALESCE(
       private.workspace_role_for_user(NEW.workspace_id, NEW.responsavel_user_id) IN ('owner', 'editor'),
       false
     ) THEN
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
$function$;
REVOKE ALL ON FUNCTION private.validar_responsavel_obras_acao() FROM PUBLIC, anon, authenticated;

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
    AND COALESCE(
      private.workspace_role_for_user(a.workspace_id, a.responsavel_user_id) IN ('owner', 'editor'),
      false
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
REVOKE ALL ON FUNCTION private.notificar_comentario_obras_acao() FROM PUBLIC, anon, authenticated;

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

  IF NEW.responsavel_user_id IS NOT NULL
     AND NOT COALESCE(
       private.workspace_role_for_user(NEW.workspace_id, NEW.responsavel_user_id) IN ('owner', 'editor'),
       false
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
REVOKE ALL ON FUNCTION private.validar_obras_actividade() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.inspect_can_manage_establishment_membership(
  _organisation_id uuid,
  _establishment_id uuid,
  _target_user_id uuid,
  _target_role text,
  _operation text
)
RETURNS boolean
LANGUAGE plpgsql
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
  IF _core_role IS NULL OR _core_role NOT IN ('owner', 'editor') THEN
    RETURN false;
  END IF;

  IF _operation = 'grant' THEN
    _target_core_role := private.workspace_role_for_user(_workspace_id, _target_user_id);
    IF _target_core_role IS NULL
       OR (_target_role <> 'viewer' AND _target_core_role NOT IN ('owner', 'editor')) THEN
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
                      AND private.workspace_role_for_user(w.id, wm.user_id) IN ('owner', 'editor')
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

  RETURN private.inspect_has_active_establishment_role(
    _organisation_id, _establishment_id, ARRAY['manager']::text[]
  );
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_can_manage_establishment_membership(uuid, uuid, uuid, text, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.inspect_can_manage_establishment_membership(uuid, uuid, uuid, text, text)
  TO authenticated;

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
  FROM public.obras_acoes AS a
  WHERE a.id = _acao_id
  FOR KEY SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Acção não encontrada';
  END IF;

  -- The Edge Function passes only the ID obtained from auth.getUser().
  -- Repeat the workspace-write check here; this RPC is executable only by service_role.
  IF NOT COALESCE(
    private.workspace_role_for_user(v_workspace_id, _actor_id) IN ('owner', 'editor'),
    false
  ) THEN
    RAISE EXCEPTION 'Sem permissões para anexar ficheiros a esta acção';
  END IF;

  -- Preserve the authenticated actor in append-only history triggers even
  -- though this RPC runs with the server's service_role credentials.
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
    SELECT 1
    FROM storage.objects AS o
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
GRANT USAGE ON SCHEMA private TO service_role;


-- Historical Inspect reads still require a valid Core membership. A functional
-- role alone never grants access to a workspace or survives a legacy Core role.
CREATE OR REPLACE FUNCTION private.inspect_can_read_establishment_history(
  _organisation_id uuid,
  _establishment_id uuid
)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.inspect_establishment_memberships m
      JOIN public.inspect_organisations io
        ON io.id = m.inspect_organisation_id
      JOIN public.inspect_establishments e
        ON e.id = m.establishment_id
       AND e.inspect_organisation_id = m.inspect_organisation_id
      JOIN public.workspaces w
        ON w.id = io.workspace_id
      WHERE m.inspect_organisation_id = _organisation_id
        AND m.establishment_id = _establishment_id
        AND m.user_id = (SELECT auth.uid())
        AND m.role IN ('manager', 'haccp_responsible', 'viewer')
        AND m.valid_from <= clock_timestamp()
        AND (m.valid_until IS NULL OR m.valid_until > clock_timestamp())
        AND private.workspace_role_for_current_user(w.id) IS NOT NULL
    );
$function$;

REVOKE ALL ON FUNCTION private.inspect_can_read_establishment_history(uuid, uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.inspect_can_read_establishment_history(uuid, uuid)
  TO authenticated;

-- Inspect functional roles never replace Core membership or Core write rights.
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
      JOIN public.inspect_organisations io
        ON io.id = m.inspect_organisation_id
      JOIN public.inspect_establishments e
        ON e.id = m.establishment_id
       AND e.inspect_organisation_id = m.inspect_organisation_id
      JOIN public.workspaces w
        ON w.id = io.workspace_id
      WHERE io.status = 'active'
        AND e.status = 'active'
        AND m.inspect_organisation_id = _organisation_id
        AND m.establishment_id = _establishment_id
        AND m.user_id = (SELECT auth.uid())
        AND private.workspace_role_for_current_user(w.id) IS NOT NULL
        AND (
          m.role = 'viewer'
          OR private.workspace_role_for_current_user(w.id) IN ('owner', 'editor')
        )
        AND m.role = ANY (_roles)
        AND m.valid_from <= clock_timestamp()
        AND (m.valid_until IS NULL OR m.valid_until > clock_timestamp())
    );
$function$;

REVOKE ALL ON FUNCTION private.inspect_has_active_establishment_role(uuid, uuid, text[])
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.inspect_has_active_establishment_role(uuid, uuid, text[])
  TO authenticated;


-- Legacy Works entry points must delegate to the same Core role resolver.
CREATE OR REPLACE FUNCTION public.obras_can_read(_ws uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.workspace_can_read(_ws);
$function$;

CREATE OR REPLACE FUNCTION public.obras_can_write(_ws uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.workspace_can_write(_ws);
$function$;

REVOKE ALL ON FUNCTION public.obras_can_read(uuid), public.obras_can_write(uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.obras_can_read(uuid), public.obras_can_write(uuid)
  TO authenticated;

-- Vet policies are rebuilt through the canonical Core helpers, not raw membership rows.
DO $vet$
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
$vet$;

-- Alert visibility follows valid Core membership. Viewer may update their own
-- notification state, but cannot delete workspace alerts.
DROP POLICY IF EXISTS alertas_select_recipient ON public.alertas;
CREATE POLICY alertas_select_recipient
ON public.alertas FOR SELECT TO authenticated
USING (
  (user_id IS NULL OR user_id = (SELECT auth.uid()))
  AND private.workspace_can_read(workspace_id)
);

DROP POLICY IF EXISTS alertas_update ON public.alertas;
CREATE POLICY alertas_update
ON public.alertas FOR UPDATE TO authenticated
USING (
  (user_id IS NULL OR user_id = (SELECT auth.uid()))
  AND private.workspace_can_write(workspace_id)
)
WITH CHECK (
  (user_id IS NULL OR user_id = (SELECT auth.uid()))
  AND private.workspace_can_write(workspace_id)
);

DROP POLICY IF EXISTS alertas_delete ON public.alertas;
CREATE POLICY alertas_delete
ON public.alertas FOR DELETE TO authenticated
USING (
  (user_id IS NULL OR user_id = (SELECT auth.uid()))
  AND private.workspace_can_write(workspace_id)
);

-- Inspect corrective-action assignees need an active operational role and a
-- writable Core role. A historical membership alone is not sufficient.
CREATE OR REPLACE FUNCTION private.inspect_is_active_establishment_member(
  _organisation_id uuid,
  _establishment_id uuid,
  _user_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT _user_id IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.inspect_establishment_memberships m
    JOIN public.inspect_organisations io
      ON io.id = m.inspect_organisation_id
    JOIN public.inspect_establishments e
      ON e.id = m.establishment_id
     AND e.inspect_organisation_id = m.inspect_organisation_id
    JOIN public.workspaces w
      ON w.id = io.workspace_id
    WHERE io.status = 'active'
      AND e.status = 'active'
      AND m.inspect_organisation_id = _organisation_id
      AND m.establishment_id = _establishment_id
      AND m.user_id = _user_id
      AND m.role IN ('manager', 'haccp_responsible', 'staff')
      AND m.valid_from <= clock_timestamp()
      AND (m.valid_until IS NULL OR m.valid_until > clock_timestamp())
      AND private.workspace_role_for_user(w.id, _user_id) IN ('owner', 'editor')
  );
$function$;

REVOKE ALL ON FUNCTION private.inspect_is_active_establishment_member(uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated;

-- Scheduled Lex alerts must target only valid, writable Core members.
CREATE OR REPLACE FUNCTION private.sincronizar_alertas_prazos_juridicos_agendados()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $lex$
DECLARE
  v_count integer := 0;
BEGIN
  UPDATE public.alertas a
  SET lido = true
  WHERE a.modulo = 'juridico'
    AND a.user_id IS NOT NULL
    AND a.referencia_tipo = 'juridico_processos'
    AND a.tipo IN ('prazo_proximo', 'prazo_atrasado')
    AND a.lido = false
    AND NOT EXISTS (
      SELECT 1
      FROM public.juridico_prazos p
      JOIN public.juridico_processos proc
        ON proc.id = p.processo_id AND proc.workspace_id = p.workspace_id
      WHERE p.workspace_id = a.workspace_id
        AND p.processo_id = a.referencia_id
        AND p.responsavel_id = a.user_id
        AND p.estado = 'pendente'
        AND p.data_limite <= CURRENT_DATE + GREATEST(p.antecedencia_alerta, 0)
        AND a.data_alerta = p.data_limite
        AND a.tipo = CASE WHEN p.data_limite < CURRENT_DATE THEN 'prazo_atrasado' ELSE 'prazo_proximo' END
        AND position(('[prazo:' || p.id::text || ']') in coalesce(a.descricao, '')) > 0
        AND private.workspace_role_for_user(p.workspace_id, p.responsavel_id) IN ('owner', 'editor')
    );

  INSERT INTO public.alertas (
    workspace_id, user_id, modulo, tipo, titulo, descricao,
    data_alerta, referencia_id, referencia_tipo
  )
  SELECT
    p.workspace_id,
    p.responsavel_id,
    'juridico',
    CASE WHEN p.data_limite < CURRENT_DATE THEN 'prazo_atrasado' ELSE 'prazo_proximo' END,
    CASE WHEN p.data_limite < CURRENT_DATE THEN 'Prazo jurídico em atraso' ELSE 'Prazo jurídico próximo' END,
    p.descricao || E'\nProcesso: ' || proc.titulo ||
      E'\nData-limite: ' || to_char(p.data_limite, 'DD/MM/YYYY') ||
      E'\n[prazo:' || p.id::text || ']',
    p.data_limite,
    p.processo_id,
    'juridico_processos'
  FROM public.juridico_prazos p
  JOIN public.juridico_processos proc
    ON proc.id = p.processo_id AND proc.workspace_id = p.workspace_id
  WHERE p.responsavel_id IS NOT NULL
    AND p.estado = 'pendente'
    AND p.data_limite <= CURRENT_DATE + GREATEST(p.antecedencia_alerta, 0)
    AND private.workspace_role_for_user(p.workspace_id, p.responsavel_id) IN ('owner', 'editor')
  ON CONFLICT (workspace_id, user_id, referencia_id, referencia_tipo, tipo, data_alerta, (md5(coalesce(descricao, ''))))
    WHERE modulo = 'juridico'
      AND user_id IS NOT NULL
      AND referencia_id IS NOT NULL
      AND referencia_tipo = 'juridico_processos'
      AND tipo IN ('prazo_proximo','prazo_atrasado')
  DO NOTHING;

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$lex$;

REVOKE ALL ON FUNCTION private.sincronizar_alertas_prazos_juridicos_agendados()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.sincronizar_alertas_prazos_juridicos_agendados()
  TO postgres, service_role;

COMMIT;

-- Deployment and recovery contract:
-- - The explicit transaction ensures any failed precondition aborts the whole
--   migration without partial reconciliation.
-- - It is forward-only after success: do not restore legacy Core admin memberships.
-- - Removed Global Admin memberships are archived in a private DBA-only table.
-- - Post-deployment defects require a corrective forward migration. Recovery of
--   the singleton Global Admin identity uses the DBA-only break-glass procedure below.

BEGIN;

-- Enforce the FKT Core identity model at the database boundary.
-- Owner remains an internal workspace_members row because existing composite
-- foreign keys and module workflows depend on it. Owners cannot assign that role.
-- Legacy admin rows are retained temporarily but cease to grant write privileges.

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

-- Global Administrator memberships are removed only after the dependency checks
-- below prove there are no active operational assignments. If any dependency is
-- found, the migration aborts and requires explicit manual reconciliation.

-- Core role resolution: workspace owner is derived from workspaces.user_id;
-- legacy admin membership is treated as read-only until its owner reconciles it.
CREATE OR REPLACE FUNCTION private.workspace_role_for_current_user(_ws uuid)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
  SELECT CASE
    WHEN EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = _ws AND w.user_id = (SELECT auth.uid())
    ) THEN 'owner'
    ELSE (
      SELECT CASE WHEN wm.role = 'admin' THEN 'viewer' ELSE wm.role END
      FROM public.workspace_members wm
      WHERE wm.workspace_id = _ws AND wm.user_id = (SELECT auth.uid())
      LIMIT 1
    )
  END;
$function$;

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
SET search_path = pg_catalog, public, auth
AS $function$
  SELECT private.workspace_is_owner(_ws);
$function$;

-- Keep the public compatibility helpers aligned with the private source of truth.
CREATE OR REPLACE FUNCTION public.workspace_role_for_user(_ws uuid, _uid uuid)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
  SELECT CASE
    WHEN EXISTS (SELECT 1 FROM public.workspaces w WHERE w.id = _ws AND w.user_id = _uid)
      THEN 'owner'
    ELSE (
      SELECT CASE WHEN wm.role = 'admin' THEN 'viewer' ELSE wm.role END
      FROM public.workspace_members wm
      WHERE wm.workspace_id = _ws AND wm.user_id = _uid
      LIMIT 1
    )
  END;
$function$;

CREATE OR REPLACE FUNCTION public.workspace_can_write(_ws uuid, _uid uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
  SELECT COALESCE(public.workspace_role_for_user(_ws, _uid) IN ('owner', 'editor'), false);
$function$;

-- Legacy admin rows remain representable during the transition so the existing
-- test fixtures and customer memberships can be reconciled deliberately. They
-- are converted to read-only by the role resolver above; no write policy below
-- will treat this legacy label as a privileged role.

-- Keep existing legacy rows visible for reconciliation, but prevent owners or
-- application code from creating new admin memberships.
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
    SELECT w.user_id INTO _owner_id
    FROM public.workspaces w
    WHERE w.id = OLD.workspace_id;

    IF OLD.role = 'owner' AND OLD.user_id IS NOT DISTINCT FROM _owner_id THEN
      RAISE EXCEPTION 'A membership Owner só pode terminar com a transferência ou eliminação do workspace';
    END IF;
    RETURN OLD;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.fkt_global_admins ga
    WHERE ga.user_id = NEW.user_id
  ) THEN
    RAISE EXCEPTION 'O Administrador Global não pode ser membro de um workspace de cliente';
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

-- Reconcile the Global Administrator out of customer workspaces. Abort rather
-- than cascade or invalidate any live business responsibility.
DO $reconcile_global_admin$
BEGIN
  IF EXISTS (SELECT 1 FROM public.workspace_members wm JOIN public.fkt_global_admins ga ON ga.user_id=wm.user_id WHERE wm.role='owner') THEN
    RAISE EXCEPTION 'O Administrador Global tem uma membership Owner; reconciliação manual necessária';
  END IF;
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

-- Preserve the exact legacy membership facts before removing the platform account
-- from customer workspaces. This private archive is DBA-only and has no user grants.
CREATE TABLE IF NOT EXISTS private.fkt_workspace_membership_reconciliation_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  workspace_name text,
  workspace_owner_user_id uuid,
  member_user_id uuid NOT NULL,
  previous_role text NOT NULL,
  previous_created_at timestamptz,
  migration_version text NOT NULL,
  reason text NOT NULL,
  reconciled_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, member_user_id, migration_version)
);
REVOKE ALL ON TABLE private.fkt_workspace_membership_reconciliation_audit
  FROM PUBLIC, anon, authenticated;

INSERT INTO private.fkt_workspace_membership_reconciliation_audit (
  workspace_id, workspace_name, workspace_owner_user_id, member_user_id,
  previous_role, previous_created_at, migration_version, reason
)
SELECT wm.workspace_id, w.name, w.user_id, wm.user_id, wm.role, wm.created_at,
       '20261206180000',
       'Remoção da membership da conta Administrador Global; sem atribuições operacionais activas'
FROM public.workspace_members wm
JOIN public.fkt_global_admins ga ON ga.user_id = wm.user_id
JOIN public.workspaces w ON w.id = wm.workspace_id
ON CONFLICT (workspace_id, member_user_id, migration_version) DO NOTHING;

DELETE FROM public.workspace_members wm
USING public.fkt_global_admins ga
WHERE wm.user_id = ga.user_id;

-- Remove stale workspace selection pointers for the platform administrator.
DELETE FROM public.user_workspace_preferences p
USING public.fkt_global_admins ga
WHERE p.user_id = ga.user_id;

-- Treat legacy admin memberships as Viewer when validating an Inspect audit
-- assignee. This check reads the target's raw membership row, not the current
-- user's central role resolver.
DO $reconcile_inspect_assignee$
DECLARE
  original_definition text;
  definition text;
BEGIN
  original_definition := pg_get_functiondef(
    'private.inspect_assign_audit_role(uuid,uuid,text,timestamptz,timestamptz,text)'::regprocedure
  );
  IF position('WHEN wm.role = ''admin'' THEN ''viewer''' IN original_definition) = 0 THEN
    definition := regexp_replace(
      original_definition,
      'SELECT CASE WHEN w[.]user_id[[:space:]]*=[[:space:]]*_user_id THEN ''owner'' ELSE wm[.]role END',
      'SELECT CASE WHEN w.user_id = _user_id THEN ''owner'' WHEN wm.role = ''admin'' THEN ''viewer'' ELSE wm.role END'
    );
    IF definition = original_definition THEN
      RAISE EXCEPTION 'Não foi possível localizar a validação do papel Core do destinatário Inspect';
    END IF;
    EXECUTE definition;
  END IF;
END $reconcile_inspect_assignee$;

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
-- These legacy RPCs may already have been retired by a later migration when
-- this boundary migration is replayed by the database CI workflow.
DO $$
DECLARE
  _signature text;
BEGIN
  FOREACH _signature IN ARRAY ARRAY[
    'public.fkt_global_admin_add(text,text)',
    'public.fkt_global_admin_remove(text,text)',
    'private.fkt_global_admin_add(text,text)',
    'private.fkt_global_admin_remove(text,text)'
  ]
  LOOP
    IF to_regprocedure(_signature) IS NOT NULL THEN
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', _signature);
    END IF;
  END LOOP;
END $$;

COMMIT;

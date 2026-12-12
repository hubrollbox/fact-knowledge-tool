-- FKT V1: require Global Administrator approval before any authenticated account
-- can access Core or module data. Email confirmation remains a separate Auth step.
BEGIN;

CREATE TABLE public.fkt_account_approvals (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  requested_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  review_note text,
  CONSTRAINT fkt_account_approvals_review_state CHECK (
    (status = 'pending' AND reviewed_at IS NULL AND reviewed_by IS NULL)
    OR
    (status IN ('approved', 'rejected') AND reviewed_at IS NOT NULL AND reviewed_by IS NOT NULL)
  )
);

CREATE INDEX fkt_account_approvals_status_requested_idx
  ON public.fkt_account_approvals (status, requested_at);

CREATE TABLE public.fkt_account_approval_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  target_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  target_email text NOT NULL,
  action text NOT NULL CHECK (action IN ('approved', 'rejected')),
  note text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX fkt_account_approval_audit_created_at_idx
  ON public.fkt_account_approval_audit (created_at DESC);

ALTER TABLE public.fkt_account_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fkt_account_approval_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.fkt_account_approvals FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.fkt_account_approval_audit FROM PUBLIC, anon, authenticated;

CREATE POLICY fkt_account_approvals_admin_read
  ON public.fkt_account_approvals FOR SELECT TO authenticated
  USING (private.is_fkt_global_admin());

CREATE POLICY fkt_account_approval_audit_admin_read
  ON public.fkt_account_approval_audit FOR SELECT TO authenticated
  USING (private.is_fkt_global_admin());

CREATE OR REPLACE FUNCTION private.fkt_account_approval_audit_immutable()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  RAISE EXCEPTION 'O histórico de aprovação de contas é imutável'
    USING ERRCODE = '42501';
END;
$function$;

REVOKE ALL ON FUNCTION private.fkt_account_approval_audit_immutable() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER fkt_account_approval_audit_immutable
  BEFORE UPDATE OR DELETE ON public.fkt_account_approval_audit
  FOR EACH ROW EXECUTE FUNCTION private.fkt_account_approval_audit_immutable();

CREATE OR REPLACE FUNCTION private.fkt_account_approval_on_auth_user_created()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _is_global_admin boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM public.fkt_global_admins ga WHERE ga.user_id = NEW.id
  ) INTO _is_global_admin;

  INSERT INTO public.fkt_account_approvals (user_id, status, reviewed_at, reviewed_by, review_note)
  VALUES (
    NEW.id,
    CASE WHEN _is_global_admin THEN 'approved' ELSE 'pending' END,
    CASE WHEN _is_global_admin THEN clock_timestamp() ELSE NULL END,
    CASE WHEN _is_global_admin THEN NEW.id ELSE NULL END,
    CASE WHEN _is_global_admin THEN 'Excepção da conta Administrador Global' ELSE NULL END
  )
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.fkt_account_approval_on_auth_user_created() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS fkt_account_approval_on_auth_user_created ON auth.users;
CREATE TRIGGER fkt_account_approval_on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION private.fkt_account_approval_on_auth_user_created();

-- Existing accounts are pending, except the provisioned Global Administrator.
INSERT INTO public.fkt_account_approvals (user_id, status, reviewed_at, reviewed_by, review_note)
SELECT u.id,
       CASE WHEN ga.user_id IS NOT NULL THEN 'approved' ELSE 'pending' END,
       CASE WHEN ga.user_id IS NOT NULL THEN clock_timestamp() ELSE NULL END,
       CASE WHEN ga.user_id IS NOT NULL THEN ga.user_id ELSE NULL END,
       CASE WHEN ga.user_id IS NOT NULL THEN 'Excepção da conta Administrador Global' ELSE NULL END
FROM auth.users u
LEFT JOIN public.fkt_global_admins ga ON ga.user_id = u.id
ON CONFLICT (user_id) DO NOTHING;

CREATE OR REPLACE FUNCTION private.fkt_account_is_approved()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT auth.uid() IS NOT NULL
     AND (
       private.is_fkt_global_admin()
       OR EXISTS (
         SELECT 1 FROM public.fkt_account_approvals a
         WHERE a.user_id = auth.uid() AND a.status = 'approved'
       )
     );
$function$;

REVOKE ALL ON FUNCTION private.fkt_account_is_approved() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.fkt_account_is_approved() TO authenticated;
 
-- Account approval is a separate gate from the Core trial. These existing
-- authorization helpers are also used by Storage RLS policies for module files.
CREATE OR REPLACE FUNCTION private.workspace_can_read(_ws uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.fkt_account_is_approved()
    AND (
      private.workspace_has_owner_access(_ws)
      OR private.workspace_role_for_current_user(_ws) IS NOT NULL
    );
$function$;

CREATE OR REPLACE FUNCTION private.workspace_can_write(_ws uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.fkt_account_is_approved()
    AND (
      private.workspace_has_owner_access(_ws)
      OR COALESCE(
        private.workspace_role_for_current_user(_ws) = 'editor',
        false
      )
    );
$function$;

CREATE OR REPLACE FUNCTION private.obras_can_read(_ws uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.fkt_account_is_approved()
    AND public.workspace_can_read(_ws, auth.uid());
$function$;

CREATE OR REPLACE FUNCTION private.obras_can_write(_ws uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.fkt_account_is_approved()
    AND public.workspace_can_write(_ws, auth.uid());
$function$;

CREATE OR REPLACE FUNCTION private.inspect_has_active_establishment_role(
  _organisation_id uuid,
  _establishment_id uuid,
  _roles text[]
)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.fkt_account_is_approved()
    AND (SELECT auth.uid()) IS NOT NULL
    AND private.inspect_is_organisation_module_active(_organisation_id)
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
        AND private.workspace_role_for_user(w.id, m.user_id) IS NOT NULL
        AND m.role = ANY (_roles)
        AND m.valid_from <= clock_timestamp()
        AND (m.valid_until IS NULL OR m.valid_until > clock_timestamp())
    );
$function$;

CREATE OR REPLACE FUNCTION private.inspect_has_active_audit_assignment(
  _audit_id uuid,
  _roles text[] DEFAULT NULL::text[]
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.fkt_account_is_approved()
    AND (SELECT auth.uid()) IS NOT NULL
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
        AND private.inspect_is_organisation_module_active(io.id)
        AND (
          aa.assignment_role = 'observer'
          OR private.workspace_has_owner_access(io.workspace_id)
          OR private.workspace_role_for_current_user(io.workspace_id) = 'editor'
        )
        AND (_roles IS NULL OR aa.assignment_role = ANY(_roles))
    );
$function$;

CREATE OR REPLACE FUNCTION private.obras_campo_pode_carregar_foto(
  p_workspace_id uuid,
  p_obra_id uuid,
  p_acao_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.fkt_account_is_approved()
    AND (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.obras_acoes a
      JOIN public.obras_acessos_campo ac ON ac.workspace_id = a.workspace_id
        AND ac.user_id = (SELECT auth.uid()) AND ac.estado = 'active'
        AND (ac.valid_until IS NULL OR ac.valid_until > now())
      WHERE a.workspace_id = p_workspace_id
        AND a.obra_id = p_obra_id
        AND a.id = p_acao_id
        AND a.responsavel_user_id = (SELECT auth.uid())
        AND a.estado IN ('pendente', 'em_curso')
        AND private.workspace_module_is_active(a.workspace_id, 'obras')
    );
$function$;


CREATE OR REPLACE FUNCTION public.fkt_account_access_status()
RETURNS TABLE (
  status text,
  review_note text,
  requested_at timestamptz,
  reviewed_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Autenticação necessária' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    CASE WHEN private.is_fkt_global_admin() THEN 'approved' ELSE COALESCE(a.status, 'pending') END,
    a.review_note,
    a.requested_at,
    a.reviewed_at
  FROM (SELECT auth.uid() AS user_id) current_user_row
  LEFT JOIN public.fkt_account_approvals a ON a.user_id = current_user_row.user_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fkt_global_admin_account_approvals_list()
RETURNS TABLE (
  user_id uuid,
  email text,
  created_at timestamptz,
  email_confirmed_at timestamptz,
  requested_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT private.is_fkt_global_admin() THEN
    RAISE EXCEPTION 'Acesso reservado ao Administrador Global' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT u.id, COALESCE(u.email::text, '[sem email]'), u.created_at, u.email_confirmed_at, a.requested_at
  FROM public.fkt_account_approvals a
  JOIN auth.users u ON u.id = a.user_id
  WHERE a.status = 'pending'
    AND NOT EXISTS (SELECT 1 FROM public.fkt_global_admins ga WHERE ga.user_id = u.id)
  ORDER BY a.requested_at ASC, u.id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fkt_global_admin_review_account(
  _user_id uuid,
  _decision text,
  _note text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := auth.uid();
  _email text;
  _email_confirmed_at timestamptz;
  _current_status text;
  _clean_note text := nullif(btrim(_note), '');
BEGIN
  IF _actor IS NULL OR NOT private.is_fkt_global_admin() THEN
    RAISE EXCEPTION 'Acesso reservado ao Administrador Global' USING ERRCODE = '42501';
  END IF;
  IF _user_id IS NULL OR _user_id = _actor THEN
    RAISE EXCEPTION 'A conta Administrador Global não pode ser revista' USING ERRCODE = '22023';
  END IF;
  IF _decision IS NULL OR _decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Decisão de aprovação inválida' USING ERRCODE = '22023';
  END IF;
  IF _note IS NOT NULL AND char_length(_note) > 1000 THEN
    RAISE EXCEPTION 'A nota administrativa não pode exceder 1000 caracteres' USING ERRCODE = '22023';
  END IF;

  SELECT a.status, COALESCE(lower(u.email)::text, '[sem email]'), u.email_confirmed_at
    INTO _current_status, _email, _email_confirmed_at
  FROM public.fkt_account_approvals a
  JOIN auth.users u ON u.id = a.user_id
  WHERE a.user_id = _user_id
  FOR UPDATE OF a;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Conta não encontrada' USING ERRCODE = 'P0002';
  END IF;
  IF _current_status <> 'pending' THEN
    RAISE EXCEPTION 'A conta já foi revista' USING ERRCODE = '23514';
  END IF;
  IF _decision = 'approved' AND _email_confirmed_at IS NULL THEN
    RAISE EXCEPTION 'A confirmação do email é obrigatória antes da aprovação' USING ERRCODE = '23514';
  END IF;

  UPDATE public.fkt_account_approvals
  SET status = _decision,
      reviewed_at = clock_timestamp(),
      reviewed_by = _actor,
      review_note = _clean_note
  WHERE user_id = _user_id;

  INSERT INTO public.fkt_account_approval_audit
    (actor_user_id, target_user_id, target_email, action, note)
  VALUES (_actor, _user_id, _email, _decision, _clean_note);

  RETURN _decision;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fkt_global_admin_account_approval_audit_list()
RETURNS TABLE (
  id uuid,
  actor_email text,
  target_email text,
  action text,
  note text,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT private.is_fkt_global_admin() THEN
    RAISE EXCEPTION 'Acesso reservado ao Administrador Global' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT a.id, actor.email::text, a.target_email, a.action, a.note, a.created_at
  FROM public.fkt_account_approval_audit a
  JOIN auth.users actor ON actor.id = a.actor_user_id
  ORDER BY a.created_at DESC
  LIMIT 100;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_account_access_status() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fkt_global_admin_account_approvals_list() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fkt_global_admin_review_account(uuid, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fkt_global_admin_account_approval_audit_list() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_account_access_status() TO authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_global_admin_account_approvals_list() TO authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_global_admin_review_account(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_global_admin_account_approval_audit_list() TO authenticated;

-- The PostgREST pre-request hook blocks every authenticated API request made by
-- an unapproved account, including RPCs implemented with SECURITY DEFINER.
-- Only the account-status endpoint remains available while pending.
-- The Global Administrator is always allowed.
CREATE OR REPLACE FUNCTION public.fkt_enforce_account_approval()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _request_path text := COALESCE(current_setting('request.path', true), '');
BEGIN
  IF auth.role() IS DISTINCT FROM 'authenticated' THEN
    RETURN;
  END IF;
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sessão autenticada sem identidade válida' USING ERRCODE = '42501';
  END IF;

  IF private.fkt_account_is_approved() THEN
    RETURN;
  END IF;

  IF regexp_replace(_request_path, '^(/rest/v1)?/?', '') = 'rpc/fkt_account_access_status' THEN
    RETURN;
  END IF;

  RAISE EXCEPTION 'A conta aguarda aprovação do Administrador Global'
    USING ERRCODE = '42501';
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_enforce_account_approval() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_enforce_account_approval() TO anon, authenticated;

-- Defence in depth for direct public-table access. Storage RLS policies use
-- the account-aware module helpers defined above, avoiding ownership changes
-- to Supabase-managed storage tables.
DO $account_gate_policies$
DECLARE
  _table record;
  _policy_name text := 'fkt_account_approval_gate';
BEGIN
  FOR _table IN
    SELECT n.nspname, c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind = 'r'
      AND c.relrowsecurity
      AND n.nspname = 'public'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', _policy_name, _table.nspname, _table.relname);
    EXECUTE format(
      'CREATE POLICY %I ON %I.%I AS RESTRICTIVE FOR ALL TO authenticated USING (private.fkt_account_is_approved()) WITH CHECK (private.fkt_account_is_approved())',
      _policy_name, _table.nspname, _table.relname
    );
  END LOOP;
END;
$account_gate_policies$;

-- No existing pre-request hook was configured for authenticator at the time
-- this migration was prepared. Fail closed if one appears before deployment.
DO $install_pre_request_hook$
DECLARE
  _config text[];
BEGIN
  SELECT rolconfig INTO _config FROM pg_roles WHERE rolname = 'authenticator';
  IF EXISTS (
    SELECT 1 FROM unnest(COALESCE(_config, ARRAY[]::text[])) setting
    WHERE setting LIKE 'pgrst.db_pre_request=%'
  ) THEN
    RAISE EXCEPTION 'Já existe um pgrst.db_pre_request configurado; integrar os hooks antes de aplicar esta migração';
  END IF;
END;
$install_pre_request_hook$;

ALTER ROLE authenticator SET pgrst.db_pre_request = 'public.fkt_enforce_account_approval';
NOTIFY pgrst, 'reload config';

COMMENT ON TABLE public.fkt_account_approvals IS
  'Estado de aprovação administrativa obrigatório para todas as contas, excepto o Administrador Global.';
COMMENT ON TABLE public.fkt_account_approval_audit IS
  'Histórico append-only das decisões administrativas de aprovação/rejeição de contas.';

COMMIT;
 THEN
    RETURN;
  END IF;

  RAISE EXCEPTION 'A conta aguarda aprovação do Administrador Global'
    USING ERRCODE = '42501';
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_enforce_account_approval() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_enforce_account_approval() TO anon, authenticated;

-- Defence in depth for direct public-table access. Storage RLS policies use
-- the account-aware module helpers defined above, avoiding ownership changes
-- to Supabase-managed storage tables.
DO $account_gate_policies$
DECLARE
  _table record;
  _policy_name text := 'fkt_account_approval_gate';
BEGIN
  FOR _table IN
    SELECT n.nspname, c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind = 'r'
      AND c.relrowsecurity
      AND n.nspname = 'public'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', _policy_name, _table.nspname, _table.relname);
    EXECUTE format(
      'CREATE POLICY %I ON %I.%I AS RESTRICTIVE FOR ALL TO authenticated USING (private.fkt_account_is_approved()) WITH CHECK (private.fkt_account_is_approved())',
      _policy_name, _table.nspname, _table.relname
    );
  END LOOP;
END;
$account_gate_policies$;

-- No existing pre-request hook was configured for authenticator at the time
-- this migration was prepared. Fail closed if one appears before deployment.
DO $install_pre_request_hook$
DECLARE
  _config text[];
BEGIN
  SELECT rolconfig INTO _config FROM pg_roles WHERE rolname = 'authenticator';
  IF EXISTS (
    SELECT 1 FROM unnest(COALESCE(_config, ARRAY[]::text[])) setting
    WHERE setting LIKE 'pgrst.db_pre_request=%'
  ) THEN
    RAISE EXCEPTION 'Já existe um pgrst.db_pre_request configurado; integrar os hooks antes de aplicar esta migração';
  END IF;
END;
$install_pre_request_hook$;

ALTER ROLE authenticator SET pgrst.db_pre_request = 'public.fkt_enforce_account_approval';
NOTIFY pgrst, 'reload config';

COMMENT ON TABLE public.fkt_account_approvals IS
  'Estado de aprovação administrativa obrigatório para todas as contas, excepto o Administrador Global.';
COMMENT ON TABLE public.fkt_account_approval_audit IS
  'Histórico append-only das decisões administrativas de aprovação/rejeição de contas.';

COMMIT;

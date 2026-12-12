-- Reapply the account-approval condition to the shared module authorization
-- helpers. This migration is intentionally repeatable because the database
-- concurrency workflow reapplies the earlier Core role-boundary migrations.
BEGIN;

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

COMMIT;

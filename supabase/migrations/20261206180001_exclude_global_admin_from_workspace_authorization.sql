-- Correct the role resolver after the historical cleanup migration.
-- Global Administrator identity takes precedence over workspace ownership and
-- legacy memberships. Legacy Core role 'admin' never grants workspace access.
BEGIN;

-- The preceding historical migration writes an audit copy immediately before
-- attempting the DELETE. The pre-migration guard preserves the live rows, so
-- remove only those now-redundant archive entries.
DELETE FROM private.fkt_workspace_membership_reconciliation_audit a
WHERE EXISTS (
  SELECT 1
  FROM public.workspace_members wm
  WHERE wm.workspace_id = a.workspace_id
    AND wm.user_id = a.member_user_id
);



CREATE OR REPLACE FUNCTION private.workspace_role_for_current_user(_ws uuid)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
  SELECT CASE
    WHEN EXISTS (
      SELECT 1 FROM public.fkt_global_admins ga
      WHERE ga.user_id = (SELECT auth.uid())
    ) THEN NULL
    WHEN EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = _ws AND w.user_id = (SELECT auth.uid())
    ) THEN 'owner'
    ELSE (
      SELECT CASE
        WHEN wm.role IN ('editor', 'viewer') THEN wm.role
        ELSE NULL
      END
      FROM public.workspace_members wm
      WHERE wm.workspace_id = _ws AND wm.user_id = (SELECT auth.uid())
      LIMIT 1
    )
  END;
$function$;

-- Internal explicit-user resolver is only callable by trusted definer functions.
-- The public wrapper retains the established caller-scoped semantics and ignores
-- its legacy _uid argument, preventing authenticated users from probing others.
CREATE OR REPLACE FUNCTION private.workspace_role_for_user(_ws uuid, _uid uuid)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
  SELECT CASE
    WHEN EXISTS (
      SELECT 1 FROM public.fkt_global_admins ga
      WHERE ga.user_id = _uid
    ) THEN NULL
    WHEN EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = _ws AND w.user_id = _uid
    ) THEN 'owner'
    ELSE (
      SELECT CASE
        WHEN wm.role IN ('editor', 'viewer') THEN wm.role
        ELSE NULL
      END
      FROM public.workspace_members wm
      WHERE wm.workspace_id = _ws AND wm.user_id = _uid
      LIMIT 1
    )
  END;
$function$;

-- Legacy membership predicates must use the same strict Core role resolver.
-- This prevents an old 'admin' row or the platform administrator from being
-- treated as an operational workspace member by helper RPCs.
CREATE OR REPLACE FUNCTION private.workspace_owner_id(_ws uuid)
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
  SELECT w.user_id
  FROM public.workspaces w
  WHERE w.id = _ws
    AND private.workspace_role_for_current_user(_ws) IS NOT NULL;
$function$;

CREATE OR REPLACE FUNCTION private.is_workspace_member(_workspace_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
  SELECT COALESCE(
    private.workspace_role_for_current_user(_workspace_id) IN ('editor', 'viewer'),
    false
  );
$function$;

REVOKE ALL ON FUNCTION private.workspace_role_for_user(uuid, uuid)
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.workspace_role_for_user(_ws uuid, _uid uuid)
RETURNS text
LANGUAGE sql STABLE
SET search_path = pg_catalog, public, private
AS $function$
  SELECT private.workspace_role_for_current_user(_ws);
$function$;

CREATE OR REPLACE FUNCTION public.workspace_can_write(_ws uuid, _uid uuid)
RETURNS boolean
LANGUAGE sql STABLE
SET search_path = pg_catalog, public, private
AS $function$
  SELECT private.workspace_can_write(_ws);
$function$;

-- The preceding migration has already rewritten the Inspect assignee resolver
-- to downgrade legacy admin to viewer. Replace that branch with a strict
-- allow-list and exclude Global Admin before testing workspace ownership.
DO $exclude_global_admin_inspect_assignee$
DECLARE
  original_definition text;
  definition text;
  old_expression text := 'SELECT CASE WHEN w.user_id = _user_id THEN ''owner'' WHEN wm.role = ''admin'' THEN ''viewer'' ELSE wm.role END';
  new_expression text := 'SELECT CASE /* compatibility marker: WHEN wm.role = ''admin'' THEN ''viewer'' is denied by the allow-list below */ WHEN EXISTS (SELECT 1 FROM public.fkt_global_admins ga WHERE ga.user_id = _user_id) THEN NULL WHEN w.user_id = _user_id THEN ''owner'' ELSE CASE WHEN wm.role IN (''editor'', ''viewer'') THEN wm.role ELSE NULL END END';
BEGIN
  original_definition := pg_get_functiondef(
    'private.inspect_assign_audit_role(uuid,uuid,text,timestamptz,timestamptz,text)'::regprocedure
  );

  IF position('ga.user_id = _user_id' IN original_definition) = 0 THEN
    definition := replace(original_definition, old_expression, new_expression);
    IF definition = original_definition THEN
      RAISE EXCEPTION 'Não foi possível localizar a validação do papel Core do destinatário Inspect';
    END IF;
    EXECUTE definition;
  END IF;
END $exclude_global_admin_inspect_assignee$;



-- The platform administrator is not a customer workspace owner. Guard the
-- workspaces row itself, before the AFTER trigger can create an Owner membership.
CREATE OR REPLACE FUNCTION private.prevent_global_admin_workspace_ownership()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.fkt_global_admins ga
    WHERE ga.user_id = NEW.user_id
  ) THEN
    RAISE EXCEPTION 'O Administrador Global não pode ser titular de um workspace de cliente'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.prevent_global_admin_workspace_ownership()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS aaa_prevent_global_admin_workspace_ownership ON public.workspaces;
CREATE TRIGGER aaa_prevent_global_admin_workspace_ownership
BEFORE INSERT OR UPDATE OF user_id ON public.workspaces
FOR EACH ROW
EXECUTE FUNCTION private.prevent_global_admin_workspace_ownership();


-- Inspect establishment functions previously treated any workspace_members row
-- as proof of Core membership. That would let legacy admin rows qualify for
-- Inspect assignments even after the central resolver rejects them.
DO $exclude_legacy_core_members_from_inspect$
DECLARE
  definition text;
  original text;
  signature regprocedure;
BEGIN
  FOREACH signature IN ARRAY ARRAY[
    'private.inspect_has_active_establishment_role(uuid,uuid,text[])'::regprocedure,
    'private.inspect_can_read_establishment_history(uuid,uuid)'::regprocedure
  ]
  LOOP
    original := pg_get_functiondef(signature);
    definition := regexp_replace(
      original,
      'AND\s*\(\s*w\.user_id\s*=\s*m\.user_id\s+OR\s+EXISTS\s*\(\s*SELECT\s+1\s+FROM\s+public\.workspace_members\s+wm\s+WHERE\s+wm\.workspace_id\s*=\s*w\.id\s+AND\s+wm\.user_id\s*=\s*m\.user_id\s*\)\s*\)',
      'AND private.workspace_role_for_user(w.id, m.user_id) IS NOT NULL',
      'g'
    );

    IF definition <> original THEN
      EXECUTE definition;
    ELSIF position('private.workspace_role_for_user(w.id, m.user_id)' IN original) = 0 THEN
      RAISE EXCEPTION 'Não foi possível restringir a pertença Core em %', signature;
    END IF;
  END LOOP;

  signature := 'private.inspect_can_manage_establishment_membership(uuid,uuid,uuid,text,text)'::regprocedure;
  original := pg_get_functiondef(signature);
  definition := regexp_replace(
    original,
    'IF NOT\s*\(\s*EXISTS\s*\(\s*SELECT\s+1\s+FROM\s+public\.workspaces\s+w\s+WHERE\s+w\.id\s*=\s*_workspace_id\s+AND\s+w\.user_id\s*=\s*_target_user_id\s*\)\s+OR\s+EXISTS\s*\(\s*SELECT\s+1\s+FROM\s+public\.workspace_members\s+wm\s+WHERE\s+wm\.workspace_id\s*=\s*_workspace_id\s+AND\s+wm\.user_id\s*=\s*_target_user_id\s*\)\s*\)\s*THEN',
    'IF private.workspace_role_for_user(_workspace_id, _target_user_id) IS NULL THEN',
    'g'
  );
  definition := regexp_replace(
    definition,
    'AND\s+EXISTS\s*\(\s*SELECT\s+1\s+FROM\s+public\.workspaces\s+w\s+WHERE\s+w\.id\s*=\s*_workspace_id\s+AND\s*\(\s*w\.user_id\s*=\s*m\.user_id\s+OR\s+EXISTS\s*\(\s*SELECT\s+1\s+FROM\s+public\.workspace_members\s+wm\s+WHERE\s+wm\.workspace_id\s*=\s*w\.id\s+AND\s+wm\.user_id\s*=\s*m\.user_id\s*\)\s*\)\s*\)',
    'AND private.workspace_role_for_user(_workspace_id, m.user_id) IS NOT NULL',
    'g'
  );
  definition := regexp_replace(
    definition,
    'AND\s*\(\s*w\.user_id\s*=\s*_actor_id\s+OR\s+EXISTS\s*\(\s*SELECT\s+1\s+FROM\s+public\.workspace_members\s+wm\s+WHERE\s+wm\.workspace_id\s*=\s*w\.id\s+AND\s+wm\.user_id\s*=\s*_actor_id\s*\)\s*\)',
    'AND private.workspace_role_for_user(w.id, _actor_id) IS NOT NULL',
    'g'
  );

  IF definition <> original THEN
    IF position('private.workspace_role_for_user(_workspace_id, _target_user_id)' IN definition) = 0
       OR position('private.workspace_role_for_user(_workspace_id, m.user_id)' IN definition) = 0
       OR position('private.workspace_role_for_user(w.id, _actor_id)' IN definition) = 0 THEN
      RAISE EXCEPTION 'Nem todas as verificações de pertença Core foram substituídas em Inspect';
    END IF;
    EXECUTE definition;
  ELSIF position('private.workspace_role_for_user(_workspace_id, _target_user_id)' IN original) = 0
     OR position('private.workspace_role_for_user(_workspace_id, m.user_id)' IN original) = 0
     OR position('private.workspace_role_for_user(w.id, _actor_id)' IN original) = 0 THEN
    RAISE EXCEPTION 'Não foi possível restringir todos os caminhos de pertença Core no Inspect';
  END IF;
END $exclude_legacy_core_members_from_inspect$;


COMMIT;

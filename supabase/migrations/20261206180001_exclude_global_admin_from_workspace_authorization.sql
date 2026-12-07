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

CREATE OR REPLACE FUNCTION public.workspace_role_for_user(_ws uuid, _uid uuid)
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

CREATE OR REPLACE FUNCTION public.workspace_can_write(_ws uuid, _uid uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
  SELECT COALESCE(
    public.workspace_role_for_user(_ws, _uid) IN ('owner', 'editor'),
    false
  );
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

COMMIT;

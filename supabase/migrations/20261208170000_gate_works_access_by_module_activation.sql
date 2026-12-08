-- Gate every Works/Core operational access path on active Works module status.
-- The canonical helpers are shared by Works RLS policies and related access checks.
BEGIN;

CREATE OR REPLACE FUNCTION private.obras_can_read(_ws uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.workspace_can_read(_ws)
    AND private.workspace_module_is_active(_ws, 'obras');
$function$;

CREATE OR REPLACE FUNCTION private.obras_can_write(_ws uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.workspace_can_write(_ws)
    AND private.workspace_module_is_active(_ws, 'obras');
$function$;

REVOKE ALL ON FUNCTION private.obras_can_read(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.obras_can_write(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.obras_can_read(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.obras_can_write(uuid) TO authenticated;

COMMIT;

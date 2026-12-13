-- Apply the Works entitlement gate centrally to every existing write path.
-- Historical reads and explicit lifecycle/admin operations remain independent.
BEGIN;

CREATE OR REPLACE FUNCTION private.obras_can_write(_ws uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.fkt_account_is_approved()
    AND public.workspace_can_write(_ws, (SELECT auth.uid()))
    AND private.workspace_module_is_active(_ws, 'obras');
$function$;

REVOKE ALL ON FUNCTION private.obras_can_write(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.obras_can_write(uuid) TO authenticated;

-- Preserve the legacy public wrapper, but make it use the same Works-specific
-- entitlement check rather than the generic Core workspace permission.
CREATE OR REPLACE FUNCTION public.obras_can_write(_ws uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.obras_can_write(_ws);
$function$;

REVOKE ALL ON FUNCTION public.obras_can_write(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.obras_can_write(uuid) TO authenticated;

COMMIT;

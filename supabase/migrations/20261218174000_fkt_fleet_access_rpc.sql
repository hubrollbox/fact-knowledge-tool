BEGIN;

-- Client-facing, read-only capability check. The underlying helper remains private.
CREATE OR REPLACE FUNCTION public.fkt_fleet_can(
  _workspace_id uuid,
  _capability text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.fleet_has_capability(_workspace_id,_capability);
$function$;
REVOKE ALL ON FUNCTION public.fkt_fleet_can(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fkt_fleet_can(uuid,text) TO authenticated;

COMMENT ON FUNCTION public.fkt_fleet_can(uuid,text)
  IS 'Read-only Fleet capability check. Enforces account access, workspace membership, Fleet entitlement and explicit capability grants.';

COMMIT;

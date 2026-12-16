-- Retire FKT Dev from new workspace module provisioning.
-- Keep legacy slugs and existing rows intact for compatibility and audit history.
BEGIN;

CREATE OR REPLACE FUNCTION private.can_manage_workspace_module(
  _workspace_id uuid,
  _module_slug text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT COALESCE(
    private.workspace_is_owner(_workspace_id)
    AND (
      _module_slug = 'core'
      OR (
        _module_slug IN ('juridico', 'canil', 'inspect')
        AND COALESCE(auth.jwt() -> 'app_metadata' ->> 'fkt_demo', 'false') = 'true'
        AND auth.jwt() -> 'app_metadata' ->> 'fkt_demo_workspace_id' = _workspace_id::text
      )
    ),
    false
  );
$function$;

COMMIT;

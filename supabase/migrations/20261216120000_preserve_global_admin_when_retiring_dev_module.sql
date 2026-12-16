-- Preserve Owner-equivalent Global Admin access while keeping Dev unavailable
-- for new workspace module provisioning.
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
    private.workspace_has_owner_access(_workspace_id)
    AND (private.workspace_is_owner(_workspace_id) OR private.is_fkt_global_admin())
    AND (
      _module_slug = 'core'
      OR (
        _module_slug IN ('juridico', 'canil', 'inspect')
        AND (
          private.is_fkt_global_admin()
          OR (
            COALESCE(auth.jwt() -> 'app_metadata' ->> 'fkt_demo', 'false') = 'true'
            AND auth.jwt() -> 'app_metadata' ->> 'fkt_demo_workspace_id' = _workspace_id::text
          )
        )
      )
    ),
    false
  );
$function$;

COMMIT;

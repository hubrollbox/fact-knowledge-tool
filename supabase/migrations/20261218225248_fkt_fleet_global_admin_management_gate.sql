BEGIN;

CREATE OR REPLACE FUNCTION private.can_manage_workspace_module(
  _workspace_id uuid,
  _module_slug text
)
RETURNS boolean
LANGUAGE sql
STABLE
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
      OR (
        _module_slug = 'fleet'
        AND private.is_fkt_global_admin()
      )
    ),
    false
  );
$function$;

REVOKE ALL ON FUNCTION private.can_manage_workspace_module(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.can_manage_workspace_module(uuid, text) TO authenticated;

COMMIT;

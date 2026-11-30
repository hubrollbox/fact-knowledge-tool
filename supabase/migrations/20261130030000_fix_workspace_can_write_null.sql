-- Make workspace write authorization total: users without a role must be denied.
-- A NULL result bypasses PL/pgSQL checks written as IF NOT can_write(...).
CREATE OR REPLACE FUNCTION private.workspace_can_write(_ws uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
  SELECT COALESCE(
    private.workspace_role_for_current_user(_ws) IN ('owner', 'admin', 'editor'),
    false
  );
$$;

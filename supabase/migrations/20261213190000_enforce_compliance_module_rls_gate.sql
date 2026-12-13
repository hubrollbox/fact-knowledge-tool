-- Apply the independent Compliance entitlement gate to every RLS-protected
-- Compliance table that is scoped by workspace_id.
-- Existing permissive workspace policies remain mandatory; this restrictive
-- policy only adds the active-module requirement.
BEGIN;

DO $compliance_module_gates$
DECLARE
  _table record;
BEGIN
  FOR _table IN
    SELECT c.relname AS tablename
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN information_schema.columns col
      ON col.table_schema = n.nspname
     AND col.table_name = c.relname
     AND col.column_name = 'workspace_id'
    WHERE n.nspname = 'public'
      AND c.relkind IN ('r', 'p')
      AND c.relrowsecurity
      AND c.relname LIKE 'compliance_%'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I',
      'fkt_module_access_gate', _table.tablename);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (private.workspace_module_access_allowed(workspace_id, %L)) WITH CHECK (private.workspace_module_access_allowed(workspace_id, %L))',
      'fkt_module_access_gate',
      _table.tablename,
      'compliance',
      'compliance'
    );
  END LOOP;
END;
$compliance_module_gates$;

COMMIT;

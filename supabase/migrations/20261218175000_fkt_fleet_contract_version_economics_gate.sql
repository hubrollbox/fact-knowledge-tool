BEGIN;

-- Contract versions may contain remuneration, deductions and other economic
-- terms. Reading and creating a version therefore require both capabilities.
DROP POLICY IF EXISTS fleet_contract_versions_insert ON public.fleet_contract_versions;
CREATE POLICY fleet_contract_versions_insert ON public.fleet_contract_versions
  FOR INSERT TO authenticated
  WITH CHECK (
    private.fleet_has_capability(workspace_id,'manage_fleet')
    AND private.fleet_has_capability(workspace_id,'view_economics')
    AND created_by=(SELECT auth.uid())
  );

COMMENT ON POLICY fleet_contract_versions_select ON public.fleet_contract_versions
  IS 'Contract terms require both Fleet visibility and explicit economics visibility.';
COMMENT ON POLICY fleet_contract_versions_insert ON public.fleet_contract_versions
  IS 'Creating a contract version requires Fleet management and economics visibility.';

COMMIT;

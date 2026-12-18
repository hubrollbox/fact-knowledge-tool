BEGIN;

-- Both reading and creating contractual terms require explicit visibility
-- in the Fleet domain and the economic domain. Management alone is not
-- treated as implicit read access to economic information.
DROP POLICY IF EXISTS fleet_contract_versions_insert ON public.fleet_contract_versions;
CREATE POLICY fleet_contract_versions_insert ON public.fleet_contract_versions
  FOR INSERT TO authenticated
  WITH CHECK (
    private.fleet_has_capability(workspace_id,'view_fleet')
    AND private.fleet_has_capability(workspace_id,'manage_fleet')
    AND private.fleet_has_capability(workspace_id,'view_economics')
    AND created_by=(SELECT auth.uid())
  );

COMMENT ON POLICY fleet_contract_versions_insert ON public.fleet_contract_versions
  IS 'Contract version creation requires view_fleet, manage_fleet and view_economics capabilities.';

COMMIT;

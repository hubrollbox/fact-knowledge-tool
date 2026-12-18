BEGIN;

-- Contract terms are economic data. A manage_fleet grant must not implicitly
-- grant visibility into terms; both read and create require explicit economics.
DROP POLICY IF EXISTS fleet_contract_versions_select ON public.fleet_contract_versions;
CREATE POLICY fleet_contract_versions_select ON public.fleet_contract_versions
  FOR SELECT TO authenticated
  USING (
    private.fleet_has_capability(workspace_id,'view_fleet')
    AND private.fleet_has_capability(workspace_id,'view_economics')
  );

DROP POLICY IF EXISTS fleet_contract_versions_insert ON public.fleet_contract_versions;
CREATE POLICY fleet_contract_versions_insert ON public.fleet_contract_versions
  FOR INSERT TO authenticated
  WITH CHECK (
    private.fleet_has_capability(workspace_id,'view_fleet')
    AND private.fleet_has_capability(workspace_id,'manage_fleet')
    AND private.fleet_has_capability(workspace_id,'view_economics')
    AND created_by=(SELECT auth.uid())
  );

COMMENT ON POLICY fleet_contract_versions_select ON public.fleet_contract_versions
  IS 'Contract terms require explicit Fleet and economics visibility.';
COMMENT ON POLICY fleet_contract_versions_insert ON public.fleet_contract_versions
  IS 'Contract version creation requires Fleet visibility, management and economics visibility.';

COMMIT;

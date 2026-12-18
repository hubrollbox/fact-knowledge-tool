BEGIN;

-- Imported rows may contain economic and personal information. Raw source
-- payloads require both Fleet and economics visibility.
DROP POLICY IF EXISTS fleet_import_rows_select ON public.fleet_import_rows;
CREATE POLICY fleet_import_rows_select ON public.fleet_import_rows
  FOR SELECT TO authenticated
  USING (
    private.fleet_has_capability(workspace_id,'view_fleet')
    AND private.fleet_has_capability(workspace_id,'view_economics')
  );

-- Clients must not manufacture or promote import batches/rows. Until a
-- validated ingestion service exists, these tables are read-only to clients.
DROP POLICY IF EXISTS fleet_import_batches_insert ON public.fleet_import_batches;
DROP POLICY IF EXISTS fleet_import_batches_update ON public.fleet_import_batches;
DROP POLICY IF EXISTS fleet_import_rows_insert ON public.fleet_import_rows;
DROP POLICY IF EXISTS fleet_import_rows_update ON public.fleet_import_rows;

REVOKE INSERT,UPDATE,DELETE ON TABLE public.fleet_import_batches,public.fleet_import_rows
  FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.fleet_import_batches,public.fleet_import_rows TO authenticated;

COMMENT ON TABLE public.fleet_import_rows IS
  'Linhas de origem minimizadas e resultado de mapeamento. Acesso de leitura exige Fleet e economia; escrita reservada a ingestão server-side validada.';

COMMIT;

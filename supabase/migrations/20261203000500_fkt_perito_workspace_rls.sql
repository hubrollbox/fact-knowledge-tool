-- FKT Perito phase 4: workspace-scoped read access only.
-- Writes remain closed until audited server-side operations enforce authorship,
-- field ownership, state transitions and report issuance atomically.
BEGIN;

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'perito_cases',
    'perito_properties',
    'perito_case_properties',
    'perito_inspections',
    'perito_inspection_areas',
    'perito_observations',
    'perito_evidence',
    'perito_measurements',
    'perito_analysis_entries',
    'perito_reports',
    'perito_report_versions'
  ]
  LOOP
    EXECUTE format(
      'REVOKE ALL PRIVILEGES ON TABLE public.%I FROM PUBLIC, anon, authenticated',
      t
    );
    EXECUTE format(
      'GRANT SELECT ON TABLE public.%I TO authenticated',
      t
    );

    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_workspace_select', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_workspace_insert', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_workspace_update', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_workspace_delete', t);

    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (private.workspace_can_read(workspace_id))',
      t || '_workspace_select', t
    );
  END LOOP;
END $$;

COMMENT ON POLICY perito_cases_workspace_select ON public.perito_cases IS
  'Only authenticated members of the record workspace may read Perito cases. Writes remain closed pending audited server-side operations.';

COMMIT;

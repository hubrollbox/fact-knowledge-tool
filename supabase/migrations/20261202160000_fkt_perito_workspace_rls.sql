-- FKT Perito phase 4: workspace-scoped API access.
-- Reuses the established private workspace authorization helpers.
-- No DELETE policy: pericial records are retained and archived, not physically deleted.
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
    EXECUTE format('GRANT SELECT, INSERT, UPDATE ON TABLE public.%I TO authenticated', t);
    EXECUTE format('REVOKE DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.%I FROM PUBLIC, anon, authenticated', t);

    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_workspace_select', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_workspace_insert', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_workspace_update', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (private.workspace_can_read(workspace_id))',
      t || '_workspace_select', t
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (private.workspace_can_write(workspace_id))',
      t || '_workspace_insert', t
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (private.workspace_can_write(workspace_id)) WITH CHECK (private.workspace_can_write(workspace_id))',
      t || '_workspace_update', t
    );
  END LOOP;
END $$;

COMMENT ON POLICY perito_cases_workspace_select ON public.perito_cases IS
  'Only authenticated members of the record workspace may read Perito cases.';
COMMENT ON POLICY perito_cases_workspace_insert ON public.perito_cases IS
  'Only workspace owners, admins and editors may create Perito cases.';
COMMENT ON POLICY perito_cases_workspace_update ON public.perito_cases IS
  'Only workspace owners, admins and editors may update Perito cases; physical deletion is not exposed.';

COMMIT;

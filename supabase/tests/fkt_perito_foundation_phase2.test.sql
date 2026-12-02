-- FKT Perito foundation phase 2: inspection, evidence and report schema.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(18);

SELECT has_table('public', 'perito_inspection_areas', 'inspection areas table exists');
SELECT has_table('public', 'perito_observations', 'observations table exists');
SELECT has_table('public', 'perito_evidence', 'evidence metadata table exists');
SELECT has_table('public', 'perito_measurements', 'measurements table exists');
SELECT has_table('public', 'perito_analysis_entries', 'analysis entries table exists');
SELECT has_table('public', 'perito_reports', 'reports table exists');
SELECT has_table('public', 'perito_report_versions', 'report versions table exists');

SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.perito_inspection_areas'::regclass), 'RLS enabled on inspection areas');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.perito_observations'::regclass), 'RLS enabled on observations');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.perito_evidence'::regclass), 'RLS enabled on evidence');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.perito_measurements'::regclass), 'RLS enabled on measurements');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.perito_analysis_entries'::regclass), 'RLS enabled on analysis entries');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.perito_reports'::regclass), 'RLS enabled on reports');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.perito_report_versions'::regclass), 'RLS enabled on report versions');

SELECT ok(
  NOT has_table_privilege('anon', 'public.perito_observations', 'SELECT')
  AND has_table_privilege('authenticated', 'public.perito_observations', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'public.perito_observations', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public.perito_observations', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public.perito_observations', 'DELETE')
  AND NOT has_table_privilege('authenticated', 'public.perito_report_versions', 'INSERT'),
  'Authenticated users have read-only observation access and anon has no access'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.perito_observations'::regclass
    AND conname='perito_observations_area_same_inspection_fk')
  AND EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.perito_inspection_areas'::regclass
    AND conname='perito_inspection_areas_parent_same_inspection_fk'),
  'areas and observations are constrained to the same inspection'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.perito_report_versions'::regclass
    AND conname='perito_report_versions_report_workspace_fk'),
  'report versions are constrained to their report workspace'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.perito_report_versions'::regclass
    AND conname='perito_report_versions_issue_metadata'),
  'issued report versions require issue timestamp and author'
);

SELECT * FROM finish();
ROLLBACK;

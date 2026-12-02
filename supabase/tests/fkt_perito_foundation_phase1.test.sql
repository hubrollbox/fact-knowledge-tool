-- FKT Perito foundation phase 1: schema and deny-by-default contract.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(12);

SELECT has_table('public', 'perito_cases', 'process table exists');
SELECT has_table('public', 'perito_properties', 'property table exists');
SELECT has_table('public', 'perito_case_properties', 'case/property relation exists');
SELECT has_table('public', 'perito_inspections', 'inspection table exists');

SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid='public.perito_cases'::regclass),
  'RLS is enabled on cases'
);
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid='public.perito_properties'::regclass),
  'RLS is enabled on properties'
);
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid='public.perito_case_properties'::regclass),
  'RLS is enabled on case/property relations'
);
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid='public.perito_inspections'::regclass),
  'RLS is enabled on inspections'
);

SELECT ok(
  NOT has_table_privilege('anon', 'public.perito_cases', 'SELECT')
  AND has_table_privilege('authenticated', 'public.perito_cases', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'public.perito_cases', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public.perito_cases', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public.perito_cases', 'DELETE'),
  'Authenticated users have read-only case access and anon has no access'
);
SELECT ok(
  NOT has_table_privilege('authenticated', 'public.perito_inspections', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public.perito_inspections', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public.perito_inspections', 'DELETE'),
  'API roles cannot write or delete inspections before the permission phase'
);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.perito_case_properties'::regclass
    AND conname='perito_case_properties_case_workspace_fk')
  AND EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.perito_case_properties'::regclass
    AND conname='perito_case_properties_property_workspace_fk'),
  'case/property links enforce same-workspace composite foreign keys'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.perito_inspections'::regclass
    AND conname='perito_inspections_case_workspace_fk'),
  'inspection must reference a case in the same workspace'
);

SELECT * FROM finish();
ROLLBACK;

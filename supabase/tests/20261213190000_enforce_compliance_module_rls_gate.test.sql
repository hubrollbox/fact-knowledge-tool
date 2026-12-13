-- Compliance module entitlement gate: inactive workspaces must not read
-- or write Compliance tables, even when their ordinary workspace policy allows it.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(3);

SELECT ok(
  (SELECT count(*) = 3
   FROM pg_policies
   WHERE schemaname = 'public'
     AND tablename IN (
       'compliance_profiles',
       'compliance_treatments',
       'compliance_treatment_revisions'
     )
     AND policyname = 'fkt_module_access_gate'),
  'all F1 Compliance tables have an independent module gate'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN (
        'compliance_profiles',
        'compliance_treatments',
        'compliance_treatment_revisions'
      )
      AND policyname = 'fkt_module_access_gate'
      AND (
        permissive <> 'RESTRICTIVE'
        OR cmd <> 'ALL'
        OR roles <> ARRAY['authenticated']::name[]
        OR coalesce(qual, '') NOT LIKE '%workspace_module_access_allowed%'
        OR coalesce(with_check, '') NOT LIKE '%workspace_module_access_allowed%'
      )
  ),
  'Compliance module gates are restrictive and cover both reads and writes'
);

SELECT ok(
  (SELECT count(*) = 3
   FROM pg_policies
   WHERE schemaname = 'public'
     AND tablename IN (
       'compliance_profiles',
       'compliance_treatments',
       'compliance_treatment_revisions'
     )
     AND policyname = 'fkt_module_access_gate'
     AND coalesce(qual, '') LIKE '%compliance%'
     AND coalesce(with_check, '') LIKE '%compliance%'),
  'the gate checks the Compliance entitlement in USING and WITH CHECK'
);

SELECT * FROM finish();
ROLLBACK;

-- Ensure Perito evidence reads stop when the module is inactive.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(6);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='perito_evidence'
      AND policyname='perito_evidence_workspace_select' AND cmd='SELECT'
      AND qual ILIKE '%workspace_module_is_active%'
      AND qual ILIKE '%perito%'
  ),
  'Evidence metadata reads require active Perito module'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='storage' AND tablename='objects'
      AND policyname='FKT Perito evidence read' AND cmd='SELECT'
      AND qual ILIKE '%workspace_module_is_active%'
      AND qual ILIKE '%perito%'
  ),
  'Private Storage reads require active Perito module'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='storage' AND tablename='objects'
      AND policyname='FKT Perito evidence read' AND cmd='SELECT'
      AND qual ILIKE '%perito_evidence%'
      AND qual ILIKE '%storage_path%'
  ),
  'Storage reads remain tied to registered evidence metadata'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='storage' AND tablename='objects'
      AND policyname='FKT Perito evidence upload' AND cmd='INSERT'
      AND with_check ILIKE '%workspace_modules%'
      AND with_check ILIKE '%perito%'
  ),
  'Existing upload policy remains gated by active Perito module'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='storage' AND tablename='objects'
      AND policyname='FKT Perito evidence cleanup' AND cmd='DELETE'
      AND qual ILIKE '%workspace_module_is_active%'
      AND qual ILIKE '%perito%'
  ),
  'Existing cleanup policy remains gated by active Perito module'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='perito_evidence'
      AND policyname <> 'fkt_account_approval_gate'
      AND permissive = 'PERMISSIVE'
      AND cmd IN ('INSERT','UPDATE','DELETE','ALL')
      AND roles @> ARRAY['authenticated']::name[]
  ),
  'Authenticated users still cannot directly mutate evidence metadata'
);

SELECT * FROM finish();
ROLLBACK;

-- Regression coverage for the VAT policy overlap.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(5);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='obras_taxas_iva'
    AND policyname='obras_taxas_iva_read' AND cmd='SELECT'),
  'Authenticated VAT reads retain their dedicated policy'
);

SELECT ok(
  NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='obras_taxas_iva'
    AND cmd='ALL' AND policyname <> 'fkt_account_approval_gate'),
  'No ALL policy overlaps with the SELECT policy'
);

SELECT ok(
  (SELECT count(*)=1 FROM pg_policies WHERE schemaname='public' AND tablename='obras_taxas_iva'
    AND cmd='SELECT'),
  'Exactly one permissive SELECT policy remains'
);

SELECT ok(
  (SELECT count(*)=1 FROM pg_policies WHERE schemaname='public' AND tablename='obras_taxas_iva'
    AND policyname='obras_taxas_iva_global_admin_insert' AND cmd='INSERT')
  AND (SELECT count(*)=1 FROM pg_policies WHERE schemaname='public' AND tablename='obras_taxas_iva'
    AND policyname='obras_taxas_iva_global_admin_update' AND cmd='UPDATE')
  AND (SELECT count(*)=1 FROM pg_policies WHERE schemaname='public' AND tablename='obras_taxas_iva'
    AND policyname='obras_taxas_iva_global_admin_delete' AND cmd='DELETE'),
  'Global-admin write policies are separated by operation'
);

SELECT ok(
  has_table_privilege('authenticated','public.obras_taxas_iva','INSERT')
  AND has_table_privilege('authenticated','public.obras_taxas_iva','UPDATE')
  AND has_table_privilege('authenticated','public.obras_taxas_iva','DELETE'),
  'Authenticated write grants remain constrained by RLS policies'
);

SELECT * FROM finish();
ROLLBACK;

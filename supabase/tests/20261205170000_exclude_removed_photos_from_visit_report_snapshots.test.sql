-- Verify newly issued visit-report snapshots exclude logically removed photos.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(2);

SELECT ok(
  position('fv.removed_at IS NULL' IN pg_get_functiondef('public.emitir_relatorio_visita(uuid)'::regprocedure)) > 0,
  'visit-level photos in report snapshots exclude logically removed records'
);

SELECT ok(
  position('fo.removed_at IS NULL' IN pg_get_functiondef('public.emitir_relatorio_visita(uuid)'::regprocedure)) > 0,
  'occurrence-level photos in report snapshots exclude logically removed records'
);

SELECT * FROM finish();
ROLLBACK;

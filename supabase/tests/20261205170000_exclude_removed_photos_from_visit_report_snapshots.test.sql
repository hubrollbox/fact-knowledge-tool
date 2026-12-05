-- Verify newly issued visit-report snapshots exclude logically removed photos.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(2);

SELECT like(
  pg_get_functiondef('public.emitir_relatorio_visita(uuid)'::regprocedure),
  '%fv.removed_at IS NULL%',
  'visit-level photos in report snapshots exclude logically removed records'
);

SELECT like(
  pg_get_functiondef('public.emitir_relatorio_visita(uuid)'::regprocedure),
  '%fo.removed_at IS NULL%',
  'occurrence-level photos in report snapshots exclude logically removed records'
);

SELECT * FROM finish();
ROLLBACK;

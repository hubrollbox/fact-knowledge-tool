-- Keep logically removed photographic evidence out of newly issued visit-report snapshots.
-- The live RPC is patched only when its two known photo predicates match exactly.
-- This guard prevents silently applying the change to a materially different function body.
BEGIN;

DO $migration$
DECLARE
  v_definition text;
  v_visit_predicate text := 'AND fv.workspace_id = v.workspace_id';
  v_occurrence_predicate text := 'WHERE fo.workspace_id = v.workspace_id';
BEGIN
  SELECT pg_get_functiondef('public.emitir_relatorio_visita(uuid)'::regprocedure)
    INTO v_definition;

  IF length(v_definition) - length(replace(v_definition, v_visit_predicate, '')) <> length(v_visit_predicate) THEN
    RAISE EXCEPTION 'Unexpected visit-photo predicate in emitir_relatorio_visita(uuid); reconcile the function before applying this migration';
  END IF;

  IF length(v_definition) - length(replace(v_definition, v_occurrence_predicate, '')) <> length(v_occurrence_predicate) THEN
    RAISE EXCEPTION 'Unexpected occurrence-photo predicate in emitir_relatorio_visita(uuid); reconcile the function before applying this migration';
  END IF;

  IF position('fv.removed_at IS NULL' IN v_definition) > 0
     OR position('fo.removed_at IS NULL' IN v_definition) > 0 THEN
    RAISE EXCEPTION 'Photo-removal filters already exist; reconcile migration history before applying';
  END IF;

  v_definition := replace(
    v_definition,
    v_visit_predicate,
    v_visit_predicate || E'\n        AND fv.removed_at IS NULL'
  );
  v_definition := replace(
    v_definition,
    v_occurrence_predicate,
    v_occurrence_predicate || E'\n        AND fo.removed_at IS NULL'
  );

  EXECUTE v_definition;
END;
$migration$;

COMMIT;

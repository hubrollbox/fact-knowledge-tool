-- FKT Works #139: append-only contract lineage contract.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(3);

SELECT has_function(
  'private',
  'impedir_alteracao_obras_orcamento_linhas_linhagem',
  ARRAY[]::text[],
  'Append-only lineage guard function exists'
);
SELECT has_trigger(
  'public',
  'obras_orcamento_linhas_linhagem',
  'obras_orcamento_linhas_linhagem_immutable',
  'Lineage rows reject updates and deletes'
);
SELECT ok(
  position('BEFORE UPDATE OR DELETE' IN (
    SELECT pg_get_triggerdef(t.oid)
    FROM pg_trigger t
    WHERE t.tgrelid = 'public.obras_orcamento_linhas_linhagem'::regclass
      AND t.tgname = 'obras_orcamento_linhas_linhagem_immutable'
  )) > 0,
  'The immutability trigger covers both update and delete'
);

SELECT * FROM finish();
ROLLBACK;

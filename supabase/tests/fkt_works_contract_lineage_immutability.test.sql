-- FKT Works #139: append-only contract lineage.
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
  (
    SELECT (t.tgtype & 8) <> 0 AND (t.tgtype & 16) <> 0
    FROM pg_trigger t
    WHERE t.tgrelid = 'public.obras_orcamento_linhas_linhagem'::regclass
      AND t.tgname = 'obras_orcamento_linhas_linhagem_immutable'
      AND NOT t.tgisinternal
  ),
  'The immutability trigger covers both DELETE and UPDATE events'
);

SELECT * FROM finish();
ROLLBACK;

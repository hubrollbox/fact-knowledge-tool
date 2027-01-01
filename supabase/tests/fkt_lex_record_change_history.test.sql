-- FKT Lex: database invariants for FIRAC record change history.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(1);

SELECT extensions.lives_ok($test$ DO $body$
DECLARE
  _table text;
BEGIN
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.juridico_registo_alteracoes'::regclass) THEN
    RAISE EXCEPTION 'Change history must enforce RLS';
  END IF;

  IF has_table_privilege('anon', 'public.juridico_registo_alteracoes', 'SELECT')
    OR has_table_privilege('authenticated', 'public.juridico_registo_alteracoes', 'INSERT')
    OR has_table_privilege('authenticated', 'public.juridico_registo_alteracoes', 'UPDATE')
    OR has_table_privilege('authenticated', 'public.juridico_registo_alteracoes', 'DELETE')
    OR has_table_privilege('authenticated', 'public.juridico_registo_alteracoes', 'TRUNCATE') THEN
    RAISE EXCEPTION 'Change history grants are not least-privilege';
  END IF;

  IF NOT has_table_privilege('authenticated', 'public.juridico_registo_alteracoes', 'SELECT') THEN
    RAISE EXCEPTION 'Authenticated workspace members must be able to read change history';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.juridico_registo_alteracoes'::regclass
      AND tgname = 'juridico_registo_alteracoes_immutable'
      AND tgenabled = 'A'
  ) THEN
    RAISE EXCEPTION 'Change history must be immutable';
  END IF;

  FOREACH _table IN ARRAY ARRAY[
    'juridico_factos','juridico_questoes','juridico_fontes','juridico_aplicacoes'
  ] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_trigger
      WHERE tgrelid = format('public.%I', _table)::regclass
        AND tgname = 'fkt_lex_capture_change'
        AND NOT tgisinternal
    ) THEN
      RAISE EXCEPTION 'Missing change capture trigger on public.%', _table;
    END IF;
  END LOOP;
END;
$body$ $test$, 'FKT Lex FIRAC record change history is RLS-protected, immutable and captured');

SELECT * FROM finish();
ROLLBACK;

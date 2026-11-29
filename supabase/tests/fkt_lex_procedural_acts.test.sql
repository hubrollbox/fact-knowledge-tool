-- FKT Lex: procedural acts and immutable audit trail database invariants.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(1);

SELECT extensions.lives_ok($test$ DO $$
DECLARE
  _table text;
BEGIN
  FOREACH _table IN ARRAY ARRAY[
    'juridico_actos_processuais',
    'juridico_actos_processuais_eventos'
  ] LOOP
    IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = format('public.%I', _table)::regclass) THEN
      RAISE EXCEPTION 'RLS is not enabled on public.%', _table;
    END IF;
    IF has_table_privilege('anon', format('public.%I', _table), 'SELECT')
      OR has_table_privilege('anon', format('public.%I', _table), 'INSERT')
      OR has_table_privilege('anon', format('public.%I', _table), 'UPDATE')
      OR has_table_privilege('anon', format('public.%I', _table), 'DELETE') THEN
      RAISE EXCEPTION 'anon retains direct privileges on public.%', _table;
    END IF;
  END LOOP;

  IF NOT has_table_privilege('authenticated', 'public.juridico_actos_processuais', 'SELECT')
    OR NOT has_table_privilege('authenticated', 'public.juridico_actos_processuais', 'INSERT')
    OR NOT has_table_privilege('authenticated', 'public.juridico_actos_processuais', 'UPDATE')
    OR NOT has_table_privilege('authenticated', 'public.juridico_actos_processuais', 'DELETE') THEN
    RAISE EXCEPTION 'authenticated must retain CRUD privileges on procedural acts';
  END IF;

  IF NOT has_table_privilege('authenticated', 'public.juridico_actos_processuais_eventos', 'SELECT')
    OR has_table_privilege('authenticated', 'public.juridico_actos_processuais_eventos', 'INSERT')
    OR has_table_privilege('authenticated', 'public.juridico_actos_processuais_eventos', 'UPDATE')
    OR has_table_privilege('authenticated', 'public.juridico_actos_processuais_eventos', 'DELETE')
    OR has_table_privilege('authenticated', 'public.juridico_actos_processuais_eventos', 'TRUNCATE') THEN
    RAISE EXCEPTION 'Procedural act audit must be read-only for authenticated';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.juridico_actos_processuais'::regclass
      AND tgname = 'juridico_actos_processuais_audit'
      AND NOT tgisinternal
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.juridico_actos_processuais_eventos'::regclass
      AND tgname = 'juridico_actos_eventos_immutable'
      AND tgenabled = 'A'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.juridico_actos_processuais_eventos'::regclass
      AND tgname = 'juridico_actos_eventos_no_truncate'
      AND tgenabled = 'A'
  ) THEN
    RAISE EXCEPTION 'Audit or append-only protection trigger is missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.juridico_actos_processuais_eventos'::regclass
      AND conname = 'juridico_actos_eventos_process_workspace_fk'
      AND contype = 'f' AND confdeltype = 'r'
  ) THEN
    RAISE EXCEPTION 'Process deletion must be restricted while act audit exists';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'juridico_actos_processuais'
      AND policyname = 'juridico_actos_processuais_insert'
      AND with_check LIKE '%created_by%'
  ) THEN
    RAISE EXCEPTION 'Act creation must bind created_by to authenticated actor';
  END IF;

  IF has_function_privilege('authenticated', 'public.record_juridico_acto_processual_event()', 'EXECUTE')
    OR has_function_privilege('anon', 'public.record_juridico_acto_processual_event()', 'EXECUTE') THEN
    RAISE EXCEPTION 'Audit trigger function must not be directly executable by API roles';
  END IF;
END;
$$ $test$, 'FKT Lex procedural acts are workspace-scoped and audit history is append-only');

SELECT * FROM finish();
ROLLBACK;
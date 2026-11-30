-- Regression coverage for the three pending security/integrity hardenings.
-- Runs after the complete local migration chain; no production data is touched.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(4);

SELECT is(
  private.workspace_can_write('f3003000-0000-4000-8000-000000000001'::uuid),
  false,
  'A caller without an authenticated workspace role is explicitly denied'
);

SELECT extensions.lives_ok($test$ DO $$
DECLARE
  _table text;
BEGIN
  FOREACH _table IN ARRAY ARRAY[
    'juridico_factos','juridico_questoes','juridico_fontes','juridico_aplicacoes'
  ] LOOP
    IF has_table_privilege('anon', format('public.%I', _table), 'SELECT')
      OR has_table_privilege('anon', format('public.%I', _table), 'INSERT')
      OR has_table_privilege('anon', format('public.%I', _table), 'UPDATE')
      OR has_table_privilege('anon', format('public.%I', _table), 'DELETE') THEN
      RAISE EXCEPTION 'anon retains table privileges on public.%', _table;
    END IF;
    IF NOT has_table_privilege('authenticated', format('public.%I', _table), 'SELECT')
      OR NOT has_table_privilege('authenticated', format('public.%I', _table), 'UPDATE') THEN
      RAISE EXCEPTION 'authenticated lost required FIRAC privileges on public.%', _table;
    END IF;
  END LOOP;
END;
$$ $test$,
'FIRAC tables deny anon while retaining required authenticated access');

SELECT ok(
  to_regprocedure('public.emitir_relatorio_visita(uuid)') IS NOT NULL
  AND to_regprocedure('public.emitir_relatorio_visita(uuid,jsonb)') IS NOT NULL,
  'Server-generated and compatibility report RPC overloads both exist'
);

SELECT extensions.lives_ok($test$ DO $$
DECLARE
  _server regprocedure := 'public.emitir_relatorio_visita(uuid)'::regprocedure;
  _legacy regprocedure := 'public.emitir_relatorio_visita(uuid,jsonb)'::regprocedure;
BEGIN
  IF NOT (SELECT prosecdef FROM pg_proc WHERE oid = _server) THEN
    RAISE EXCEPTION 'Server report RPC must be SECURITY DEFINER';
  END IF;
  IF (SELECT prosecdef FROM pg_proc WHERE oid = _legacy) THEN
    RAISE EXCEPTION 'Legacy compatibility overload must be SECURITY INVOKER';
  END IF;
  IF has_function_privilege('anon', _server, 'EXECUTE')
    OR has_function_privilege('anon', _legacy, 'EXECUTE') THEN
    RAISE EXCEPTION 'anon/PUBLIC retains report RPC execution';
  END IF;
  IF NOT has_function_privilege('authenticated', _server, 'EXECUTE')
    OR NOT has_function_privilege('authenticated', _legacy, 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated lacks report RPC execution';
  END IF;
END;
$$ $test$,
'Report RPC execution modes and grants enforce the reviewed security boundary');

SELECT * FROM finish();
ROLLBACK;

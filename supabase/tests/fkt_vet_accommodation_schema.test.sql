-- Catalog assertions for FKT Vet accommodation capacity schema.
-- Run after applying migrations with: supabase test db
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(1);

SELECT extensions.lives_ok($test$ DO $$
DECLARE
  _table text;
  _policy text;
BEGIN
  FOREACH _table IN ARRAY ARRAY[
    'canil_instalacoes',
    'canil_espacos',
    'canil_reservas_historico'
  ] LOOP
    IF to_regclass(format('public.%I', _table)) IS NULL THEN
      RAISE EXCEPTION 'Missing accommodation table: %', _table;
    END IF;
  END LOOP;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'canil_reservas'
      AND column_name = 'espaco_id'
      AND is_nullable = 'YES'
  ) THEN
    RAISE EXCEPTION 'Reservation space reference must be nullable to preserve legacy reservations';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'canil_reservas_espaco_fkey'
      AND contype = 'f'
      AND confdeltype = 'r'
  ) THEN
    RAISE EXCEPTION 'Reservation space FK must be workspace-scoped and restrictive';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.canil_reservas'::regclass
      AND tgname = 'canil_reservas_validate_espaco'
      AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'Transactional reservation capacity trigger is missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.canil_espacos'::regclass
      AND tgname = 'canil_espacos_capacity_guard'
      AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'Capacity reduction guard is missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.canil_reservas'::regclass
      AND tgname = 'canil_reservas_history'
      AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'Reservation audit history trigger is missing';
  END IF;

  FOREACH _table IN ARRAY ARRAY['canil_instalacoes', 'canil_espacos', 'canil_reservas_historico'] LOOP
    IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = format('public.%I', _table)::regclass) THEN
      RAISE EXCEPTION 'RLS is not enabled on public.%', _table;
    END IF;
    IF has_table_privilege('anon', format('public.%I', _table), 'SELECT')
      OR has_table_privilege('anon', format('public.%I', _table), 'INSERT')
      OR has_table_privilege('anon', format('public.%I', _table), 'UPDATE')
      OR has_table_privilege('anon', format('public.%I', _table), 'DELETE') THEN
      RAISE EXCEPTION 'anon retains a direct privilege on public.%', _table;
    END IF;
  END LOOP;

  FOREACH _policy IN ARRAY ARRAY[
    'canil_instalacoes_select','canil_instalacoes_insert','canil_instalacoes_update',
    'canil_espacos_select','canil_espacos_insert','canil_espacos_update',
    'canil_reservas_historico_select'
  ] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public'
        AND policyname = _policy
        AND 'authenticated' = ANY (roles)
    ) THEN
      RAISE EXCEPTION 'Missing authenticated accommodation policy: %', _policy;
    END IF;
  END LOOP;
END;
$$ $test$, 'FKT Vet accommodation schema has workspace constraints, RLS and capacity/history triggers');

SELECT * FROM finish();
ROLLBACK;

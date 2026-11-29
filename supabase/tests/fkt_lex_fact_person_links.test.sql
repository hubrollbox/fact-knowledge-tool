-- FKT Lex: fact-to-participant relation integrity and workspace isolation invariants.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(1);

SELECT extensions.lives_ok($test$ DO $$
BEGIN
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.juridico_factos_partes'::regclass) THEN
    RAISE EXCEPTION 'RLS is not enabled on juridico_factos_partes';
  END IF;

  IF has_table_privilege('anon', 'public.juridico_factos_partes', 'SELECT')
    OR has_table_privilege('anon', 'public.juridico_factos_partes', 'INSERT')
    OR has_table_privilege('anon', 'public.juridico_factos_partes', 'UPDATE')
    OR has_table_privilege('anon', 'public.juridico_factos_partes', 'DELETE') THEN
    RAISE EXCEPTION 'anon retains privileges on juridico_factos_partes';
  END IF;

  IF NOT has_table_privilege('authenticated', 'public.juridico_factos_partes', 'SELECT')
    OR NOT has_table_privilege('authenticated', 'public.juridico_factos_partes', 'INSERT')
    OR NOT has_table_privilege('authenticated', 'public.juridico_factos_partes', 'DELETE')
    OR has_table_privilege('authenticated', 'public.juridico_factos_partes', 'UPDATE') THEN
    RAISE EXCEPTION 'authenticated privileges do not match the relation contract';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.juridico_factos_partes'::regclass
      AND conname = 'juridico_factos_partes_fact_fk'
      AND contype = 'f'
      AND pg_get_constraintdef(oid) LIKE '%FOREIGN KEY (facto_id, processo_id, workspace_id)%'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.juridico_factos_partes'::regclass
      AND conname = 'juridico_factos_partes_party_fk'
      AND contype = 'f'
      AND pg_get_constraintdef(oid) LIKE '%FOREIGN KEY (parte_id, processo_id, workspace_id)%'
  ) THEN
    RAISE EXCEPTION 'Composite foreign keys must enforce same-process and same-workspace links';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'juridico_factos_partes'
      AND policyname = 'juridico_factos_partes_select' AND roles = ARRAY['authenticated']::name[]
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'juridico_factos_partes'
      AND policyname = 'juridico_factos_partes_insert' AND roles = ARRAY['authenticated']::name[]
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'juridico_factos_partes'
      AND policyname = 'juridico_factos_partes_delete' AND roles = ARRAY['authenticated']::name[]
  ) THEN
    RAISE EXCEPTION 'Expected authenticated workspace policies are missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.juridico_factos_partes'::regclass
      AND contype = 'p' AND pg_get_constraintdef(oid) = 'PRIMARY KEY (facto_id, parte_id)'
  ) THEN
    RAISE EXCEPTION 'Duplicate fact/participant links must be prevented';
  END IF;
END;
$$ $test$, 'FKT Lex fact-participant links are workspace-scoped and constrained');

SELECT * FROM finish();
ROLLBACK;
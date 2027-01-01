-- FKT Lex #53: editable FIRAC records must retain workspace-scoped write policies.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(2);

SELECT extensions.lives_ok($test$ DO $$
DECLARE
  _table text;
  _policy text;
BEGIN
  FOREACH _table IN ARRAY ARRAY[
    'juridico_factos','juridico_questoes','juridico_fontes','juridico_aplicacoes'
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

    IF NOT has_table_privilege('authenticated', format('public.%I', _table), 'UPDATE') THEN
      RAISE EXCEPTION 'authenticated lacks UPDATE privilege on public.%', _table;
    END IF;

    _policy := _table || '_update';
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = _table
        AND policyname = _policy
        AND roles = ARRAY['authenticated']::name[]
        AND qual ILIKE '%workspace_can_write%'
        AND with_check ILIKE '%workspace_can_write%'
    ) THEN
      RAISE EXCEPTION 'Workspace-scoped UPDATE policy % is missing or incomplete', _policy;
    END IF;
  END LOOP;

  -- Conclusions are intentionally not editable in place; revisions use the audited RPC.
  IF has_table_privilege('authenticated', 'public.juridico_conclusoes', 'UPDATE')
    OR has_table_privilege('authenticated', 'public.juridico_conclusoes', 'DELETE') THEN
    RAISE EXCEPTION 'Conclusion history must remain append-only';
  END IF;
END;
$$ $test$, 'FKT Lex FIRAC updates are workspace-scoped and conclusions remain immutable');

SELECT extensions.lives_ok($test$ DO $
DO $$
DECLARE
  _definition text;
  _default text;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'juridico_factos'
      AND column_name = 'natureza' AND is_nullable = 'NO'
  ) THEN
    RAISE EXCEPTION 'juridico_factos.natureza must exist and be NOT NULL';
  END IF;

  SELECT column_default INTO _default
  FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'juridico_factos'
    AND column_name = 'natureza';
  IF _default NOT LIKE '%facto%' THEN
    RAISE EXCEPTION 'New fact records must default to natureza= fact';
  END IF;

  SELECT pg_get_constraintdef(oid) INTO _definition
  FROM pg_constraint
  WHERE conrelid = 'public.juridico_factos'::regclass
    AND conname = 'juridico_factos_natureza_check';
  IF _definition IS NULL OR _definition NOT LIKE '%facto%' OR _definition NOT LIKE '%inferencia%' THEN
    RAISE EXCEPTION 'Fact nature constraint must distinguish facto and inferencia';
  END IF;
END;
$$ $test$, 'Fact nature distinguishes facts from inferences with a safe default');

SELECT * FROM finish();
ROLLBACK;

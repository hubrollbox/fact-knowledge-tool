-- FKT Lex: keep fact nature distinct from its validation state.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(1);

SELECT extensions.lives_ok($test$ DO $body$
DECLARE
  _default text;
  _constraint text;
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'juridico_factos'
      AND column_name = 'natureza'
      AND is_nullable = 'NO'
  ) THEN
    RAISE EXCEPTION 'Fact nature must be present and NOT NULL';
  END IF;

  SELECT column_default INTO _default
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'juridico_factos'
    AND column_name = 'natureza';

  IF _default IS NULL OR _default NOT LIKE '%facto%' THEN
    RAISE EXCEPTION 'New records must default to natureza=facto';
  END IF;

  SELECT pg_get_constraintdef(oid) INTO _constraint
  FROM pg_constraint
  WHERE conrelid = 'public.juridico_factos'::regclass
    AND conname = 'juridico_factos_natureza_check';

  IF _constraint IS NULL
    OR _constraint NOT LIKE '%facto%'
    OR _constraint NOT LIKE '%inferencia%' THEN
    RAISE EXCEPTION 'Fact nature must be restricted to facto/inferencia';
  END IF;
END;
$body$ $test$, 'Fact nature is required, defaults to fact, and distinguishes inference');

SELECT * FROM finish();
ROLLBACK;

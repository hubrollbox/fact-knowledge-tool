-- Verify immutability guard for issued FKT Perito report versions.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(3);

SELECT has_function(
  'public',
  'perito_guard_issued_report_version',
  ARRAY[]::text[],
  'issued report immutability trigger function exists'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_trigger
    WHERE tgrelid = 'public.perito_report_versions'::regclass
      AND tgname = 'perito_report_versions_immutable_issued'
      AND NOT tgisinternal
  ),
  'immutability trigger is installed on report versions'
);

SELECT ok(
  (SELECT prosecdef = false
   FROM pg_proc
   WHERE oid = 'public.perito_guard_issued_report_version()'::regprocedure),
  'immutability trigger function does not run with definer privileges'
);

SELECT * FROM finish();
ROLLBACK;

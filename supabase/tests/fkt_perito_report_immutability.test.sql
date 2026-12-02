-- Verify immutability guard for issued FKT Perito report versions.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(5);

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
      AND (tgtype & 2) = 2
      AND (tgtype & 1) = 1
      AND (tgtype & 16) = 16
      AND (tgtype & 8) = 8
  ),
  'BEFORE ROW trigger covers both UPDATE and DELETE'
);

SELECT ok(
  (SELECT prosecdef = false
   FROM pg_proc
   WHERE oid = 'public.perito_guard_issued_report_version()'::regprocedure),
  'immutability trigger function does not run with definer privileges'
);

SELECT ok(
  NOT has_function_privilege('anon', 'public.perito_guard_issued_report_version()', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.perito_guard_issued_report_version()', 'EXECUTE'),
  'API roles cannot call the trigger function directly'
);

SELECT ok(
  (SELECT proconfig @> ARRAY['search_path=pg_catalog, public']
   FROM pg_proc
   WHERE oid = 'public.perito_guard_issued_report_version()'::regprocedure),
  'trigger function pins its search_path'
);

SELECT * FROM finish();
ROLLBACK;

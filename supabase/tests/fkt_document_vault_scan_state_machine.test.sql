-- FKT Cofre scan lifecycle: database transition guard and deny-by-default.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

SELECT plan(8);

SELECT has_function(
  'private',
  'fkt_document_versions_enforce_scan_transition',
  ARRAY[]::text[],
  'Scan transition guard exists in the private schema'
);

SELECT ok(
  (SELECT p.prosecdef
   FROM pg_proc p
   WHERE p.oid = 'private.fkt_document_versions_enforce_scan_transition()'::regprocedure),
  'Scan transition guard executes with its controlled definer privileges'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_proc p
    WHERE p.oid = 'private.fkt_document_versions_enforce_scan_transition()'::regprocedure
      AND 'search_path=""' = ANY (coalesce(p.proconfig, ARRAY[]::text[]))
  ),
  'Scan transition guard has an empty search_path'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_trigger
    WHERE tgrelid = 'private.fkt_document_versions'::regclass
      AND tgname = 'fkt_document_versions_scan_transition'
      AND NOT tgisinternal
  ),
  'Version updates invoke the transition guard'
);

SELECT ok(
  (SELECT array_length(t.tgattr::smallint[], 1) IS NULL
   FROM pg_trigger t
   WHERE t.tgrelid = 'private.fkt_document_versions'::regclass
     AND t.tgname = 'fkt_document_versions_scan_transition'),
  'Guard runs for every update, preventing isolated scanner metadata changes'
);

SELECT has_column(
  'private',
  'fkt_document_versions',
  'scan_sha256',
  'Scanner digest is stored separately from the upload digest'
);

SELECT ok(
  NOT has_function_privilege(
    'anon',
    'private.fkt_document_versions_enforce_scan_transition()',
    'EXECUTE'
  )
  AND NOT has_function_privilege(
    'authenticated',
    'private.fkt_document_versions_enforce_scan_transition()',
    'EXECUTE'
  ),
  'Client roles cannot invoke the transition function directly'
);

SELECT ok(
  NOT has_function_privilege(
    'service_role',
    'private.fkt_document_versions_enforce_scan_transition()',
    'EXECUTE'
  ),
  'Service role cannot invoke the trigger function as a public RPC'
);

SELECT * FROM finish();

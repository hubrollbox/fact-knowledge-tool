-- Cross-cutting regression checks for the FKT Inspect security boundary.
-- These assertions cover the whole Inspect public table/RPC/Storage surface.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;

SELECT plan(10);

SELECT is_empty(
  $q$
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public'
      AND c.relkind='r'
      AND c.relname LIKE 'inspect\_%' ESCAPE '\'
      AND NOT c.relrowsecurity
  $q$,
  'all public Inspect tables have RLS enabled'
);

SELECT is_empty(
  $q$
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public'
      AND c.relkind='r'
      AND c.relname LIKE 'inspect\_%' ESCAPE '\'
      AND (
        has_table_privilege('anon',c.oid,'SELECT')
        OR has_table_privilege('anon',c.oid,'INSERT')
        OR has_table_privilege('anon',c.oid,'UPDATE')
        OR has_table_privilege('anon',c.oid,'DELETE')
      )
  $q$,
  'anon has no direct privileges on public Inspect tables'
);

SELECT is_empty(
  $q$
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public'
      AND c.relkind='r'
      AND c.relname LIKE 'inspect\_%' ESCAPE '\'
      AND (
        has_table_privilege('authenticated',c.oid,'INSERT')
        OR has_table_privilege('authenticated',c.oid,'UPDATE')
        OR has_table_privilege('authenticated',c.oid,'DELETE')
        OR has_table_privilege('authenticated',c.oid,'TRUNCATE')
      )
  $q$,
  'authenticated cannot write directly to Inspect tables'
);

SELECT is_empty(
  $q$
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public'
      AND c.relkind='r'
      AND c.relname LIKE 'inspect\_%' ESCAPE '\'
      AND has_table_privilege('authenticated',c.oid,'SELECT')
      AND NOT EXISTS (
        SELECT 1 FROM pg_policies p
        WHERE p.schemaname='public' AND p.tablename=c.relname
      )
  $q$,
  'Inspect tables granted to authenticated have an RLS policy'
);

SELECT is_empty(
  $q$
    SELECT p.oid::regprocedure
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname IN ('public','private')
      AND p.proname LIKE 'inspect\_%' ESCAPE '\'
      AND has_function_privilege('anon',p.oid,'EXECUTE')
  $q$,
  'anon cannot execute Inspect functions'
);

SELECT is_empty(
  $q$
    SELECT p.oid::regprocedure
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname IN ('public','private')
      AND p.proname LIKE 'inspect\_%' ESCAPE '\'
      AND p.prosecdef
      AND NOT coalesce(p.proconfig,ARRAY[]::text[]) @> ARRAY['search_path=""']
  $q$,
  'all Inspect SECURITY DEFINER functions use an empty search_path'
);

SELECT ok(
  NOT has_schema_privilege('anon','private','USAGE'),
  'anon cannot use the private schema'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM storage.buckets
    WHERE id='inspect-evidencias' AND public=false
      AND file_size_limit=10485760
      AND allowed_mime_types @> ARRAY['application/pdf','image/jpeg','image/png']
  ),
  'Inspect evidence bucket is private and enforces the expected size and MIME limits'
);

SELECT is_empty(
  $q$
    SELECT p.policyname
    FROM pg_policies p
    WHERE p.schemaname='storage'
      AND p.tablename='objects'
      AND 'anon'=ANY(p.roles)
      AND coalesce(p.qual,'')||coalesce(p.with_check,'') LIKE '%inspect-evidencias%'
  $q$,
  'anon has no Storage policy for Inspect evidence'
);

SELECT is_empty(
  $q$
    SELECT p.policyname
    FROM pg_policies p
    WHERE p.schemaname='storage'
      AND p.tablename='objects'
      AND 'authenticated'=ANY(p.roles)
      AND p.cmd IN ('INSERT','UPDATE','DELETE','ALL')
      AND coalesce(p.qual,'')||coalesce(p.with_check,'') LIKE '%inspect-evidencias%'
  $q$,
  'authenticated cannot write directly to the Inspect evidence bucket'
);

SELECT * FROM finish();
ROLLBACK;

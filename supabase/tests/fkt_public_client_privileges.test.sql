-- FKT Security: public-schema client privilege regression.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(1);

SELECT lives_ok($test$
DO $$
DECLARE
  _rel record;
  _priv text;
BEGIN
  -- Anonymous table/view grants are allowlisted: published FAQ SELECT and
  -- pilot-access request INSERT only. All other direct grants are denied.
  FOR _rel IN
    SELECT c.oid, c.relname, c.relkind
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
  LOOP
    FOREACH _priv IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'] LOOP
      IF has_table_privilege('anon', _rel.oid, _priv) THEN
        IF NOT (
          (_rel.relname = 'fkt_support_faq' AND _priv = 'SELECT')
          OR (_rel.relname = 'pilot_access_requests' AND _priv = 'INSERT')
        ) THEN
          RAISE EXCEPTION 'anon retains unexpected % on public.%', _priv, _rel.relname;
        END IF;
      ELSIF (
        (_rel.relname = 'fkt_support_faq' AND _priv = 'SELECT')
        OR (_rel.relname = 'pilot_access_requests' AND _priv = 'INSERT')
      ) THEN
        RAISE EXCEPTION 'required anonymous flow lacks % on public.%', _priv, _rel.relname;
      END IF;
    END LOOP;

    IF _rel.relkind IN ('r', 'p') THEN
      FOREACH _priv IN ARRAY ARRAY['TRUNCATE', 'REFERENCES', 'TRIGGER'] LOOP
        IF has_table_privilege('anon', _rel.oid, _priv) THEN
          RAISE EXCEPTION 'anon retains unexpected % on public.%', _priv, _rel.relname;
        END IF;
      END LOOP;
    END IF;
  END LOOP;

  -- Authenticated clients must not have structural privileges on physical tables.
  FOR _rel IN
    SELECT c.oid, c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind IN ('r', 'p')
  LOOP
    FOREACH _priv IN ARRAY ARRAY['TRUNCATE', 'REFERENCES', 'TRIGGER'] LOOP
      IF has_table_privilege('authenticated', _rel.oid, _priv) THEN
        RAISE EXCEPTION 'authenticated retains unexpected % on public.%', _priv, _rel.relname;
      END IF;
    END LOOP;
  END LOOP;

  -- Anonymous clients must not execute public SECURITY DEFINER functions.
  -- has_function_privilege also detects EXECUTE inherited through PUBLIC.
  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef
      AND p.proname <> 'fkt_enforce_account_approval'
      AND has_function_privilege('anon', p.oid, 'EXECUTE')
  ) THEN
    RAISE EXCEPTION 'anon can execute a SECURITY DEFINER function in public schema';
  END IF;

  -- Anonymous role must not retain sequence access.
  IF EXISTS (
    SELECT 1
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind = 'S'
      AND (
        has_sequence_privilege('anon', c.oid, 'USAGE')
        OR has_sequence_privilege('anon', c.oid, 'SELECT')
        OR has_sequence_privilege('anon', c.oid, 'UPDATE')
      )
  ) THEN
    RAISE EXCEPTION 'anon retains direct sequence privileges in public schema';
  END IF;

  -- Defaults for objects created by the postgres migration role must stay safe.
  IF EXISTS (
    SELECT 1
    FROM pg_default_acl d
    CROSS JOIN LATERAL aclexplode(d.defaclacl) acl
    WHERE d.defaclrole = 'postgres'::regrole
      AND d.defaclnamespace = 'public'::regnamespace
      AND d.defaclobjtype IN ('r', 'S')
      AND (
        (acl.grantee IN (0, 'anon'::regrole))
        OR (
          acl.grantee = 'authenticated'::regrole
          AND acl.privilege_type IN ('TRUNCATE', 'REFERENCES', 'TRIGGER')
        )
      )
  ) THEN
    RAISE EXCEPTION 'unsafe postgres default privileges remain in public schema';
  END IF;
END
$$;
$test$, 'client roles have only the intended direct privileges in public schema');

SELECT * FROM finish();
ROLLBACK;

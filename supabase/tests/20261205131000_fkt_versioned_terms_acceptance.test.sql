CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;

SELECT plan(7);

SELECT has_table('public', 'user_terms_acceptances', 'versioned terms acceptance table exists');
SELECT has_column('public', 'user_terms_acceptances', 'terms_version', 'acceptance stores the exact terms version');
SELECT has_column('public', 'user_terms_acceptances', 'accepted_at', 'acceptance stores a database timestamp');
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.user_terms_acceptances'::regclass),
  'RLS is enabled on acceptance records'
);
SELECT ok(
  NOT has_table_privilege('authenticated', 'public.user_terms_acceptances', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public.user_terms_acceptances', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public.user_terms_acceptances', 'DELETE'),
  'authenticated users cannot forge or alter acceptance records directly'
);
SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_trigger
    WHERE tgrelid = 'auth.users'::regclass
      AND tgname = 'capture_signup_terms_acceptance'
      AND NOT tgisinternal
  ),
  'auth signup trigger records accepted terms'
);

SELECT ok(
  position('2026-12-05-v1' in pg_get_functiondef('public.capture_signup_terms_acceptance()'::regprocedure)) > 0
  AND position('fkt_signup_flow' in pg_get_functiondef('public.capture_signup_terms_acceptance()'::regprocedure)) > 0,
  'trigger validates the registration marker and exact terms version'
);

SELECT * FROM finish();
ROLLBACK;

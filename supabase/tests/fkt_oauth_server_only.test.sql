-- OAuth secrets are accessible only to trusted server code.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(14);

SELECT ok(
  NOT has_table_privilege('authenticated', 'public.oauth_tokens', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'public.oauth_tokens', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public.oauth_tokens', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public.oauth_tokens', 'DELETE'),
  'authenticated has no direct privileges on OAuth access/refresh tokens'
);

SELECT ok(
  NOT has_table_privilege('anon', 'public.oauth_tokens', 'SELECT')
  AND NOT has_table_privilege('anon', 'public.oauth_tokens', 'INSERT')
  AND NOT has_table_privilege('anon', 'public.oauth_tokens', 'UPDATE')
  AND NOT has_table_privilege('anon', 'public.oauth_tokens', 'DELETE'),
  'anon has no direct privileges on OAuth access/refresh tokens'
);

SELECT ok(
  has_table_privilege('service_role', 'public.oauth_tokens', 'SELECT')
  AND has_table_privilege('service_role', 'public.oauth_tokens', 'INSERT')
  AND has_table_privilege('service_role', 'public.oauth_tokens', 'UPDATE')
  AND has_table_privilege('service_role', 'public.oauth_tokens', 'DELETE'),
  'service_role retains server-side token access'
);

SELECT ok(
  NOT has_table_privilege('authenticated', 'public.user_oauth_credentials', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public.user_oauth_credentials', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public.user_oauth_credentials', 'DELETE'),
  'authenticated cannot write OAuth client credentials directly'
);

SELECT ok(
  NOT has_column_privilege('authenticated', 'public.user_oauth_credentials', 'client_secret', 'SELECT'),
  'authenticated cannot read the stored client secret'
);

SELECT ok(
  has_column_privilege('authenticated', 'public.user_oauth_credentials', 'client_id', 'SELECT')
  AND has_column_privilege('authenticated', 'public.user_oauth_credentials', 'provider', 'SELECT'),
  'authenticated can read non-secret credential metadata'
);

SELECT ok(
  has_table_privilege('service_role', 'public.user_oauth_credentials', 'SELECT')
  AND has_table_privilege('service_role', 'public.user_oauth_credentials', 'INSERT')
  AND has_table_privilege('service_role', 'public.user_oauth_credentials', 'UPDATE')
  AND has_table_privilege('service_role', 'public.user_oauth_credentials', 'DELETE'),
  'service_role retains server-side credential access'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='oauth_tokens'
      AND policyname <> 'fkt_account_approval_gate'
      AND cmd IN ('ALL','SELECT','INSERT','UPDATE','DELETE')
  ),
  'oauth_tokens has no direct authenticated RLS policies'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='user_oauth_credentials'
      AND policyname IN ('own','own_write','own_insert','own_update','own_delete')
  ),
  'legacy broad OAuth credential policies are removed'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='user_oauth_credentials'
      AND policyname='own_select' AND cmd='SELECT'
  ),
  'only the own-row metadata SELECT policy remains'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='user_oauth_credentials'
      AND policyname='own_select' AND cmd='SELECT'
      AND qual LIKE '%user_id = auth.uid()%'
  ),
  'metadata SELECT policy remains restricted to the authenticated user own row'
);

SELECT ok(
  has_table_privilege('authenticated', 'public.user_oauth_credentials_safe', 'SELECT')
  AND NOT has_table_privilege('anon', 'public.user_oauth_credentials_safe', 'SELECT'),
  'only authenticated users can query the safe credential view'
);

SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid='public.oauth_tokens'::regclass)
  AND (SELECT relrowsecurity FROM pg_class WHERE oid='public.user_oauth_credentials'::regclass),
  'RLS remains enabled on both OAuth tables'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='oauth_state_nonces'
      AND column_name='return_origin' AND data_type='text'
  ),
  'OAuth state nonce stores the validated return origin'
);

SELECT * FROM finish();
ROLLBACK;

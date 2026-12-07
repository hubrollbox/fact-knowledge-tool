-- Keep OAuth access/refresh tokens and client secrets server-only.
-- The browser may read only masked credential metadata through the safe view.

BEGIN;

DROP POLICY IF EXISTS "own" ON public.oauth_tokens;
DROP POLICY IF EXISTS "own_select" ON public.oauth_tokens;
REVOKE ALL ON TABLE public.oauth_tokens FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.oauth_tokens TO service_role;

-- The original FOR ALL policy survived the later own_write cleanup and must
-- be removed as well. Preserve only the metadata-only SELECT policy.
DROP POLICY IF EXISTS "own" ON public.user_oauth_credentials;
DROP POLICY IF EXISTS "own_write" ON public.user_oauth_credentials;
DROP POLICY IF EXISTS "own_insert" ON public.user_oauth_credentials;
DROP POLICY IF EXISTS "own_update" ON public.user_oauth_credentials;
DROP POLICY IF EXISTS "own_delete" ON public.user_oauth_credentials;

REVOKE ALL ON TABLE public.user_oauth_credentials FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, user_id, provider, client_id, created_at, updated_at)
  ON TABLE public.user_oauth_credentials TO authenticated;
GRANT ALL ON TABLE public.user_oauth_credentials TO service_role;

-- Keep row-level isolation for the safe invoker view. Column grants above
-- ensure authenticated users cannot select client_secret from the base table.
CREATE POLICY "own_select" ON public.user_oauth_credentials
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- The invoker view exposes only the client ID and a fixed mask, never the
-- stored client_secret. Its underlying SELECT remains scoped by own_select.
GRANT SELECT ON public.user_oauth_credentials_safe TO authenticated;
REVOKE ALL ON public.user_oauth_credentials_safe FROM PUBLIC, anon;

COMMIT;

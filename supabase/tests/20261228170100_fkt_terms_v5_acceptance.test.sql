-- The live public Terms are v5. Keep registration, explicit acceptance and
-- the protected-route guard pinned to exactly that version.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(6);

SELECT ok(
  position('2026-12-28-v5' in pg_get_functiondef('public.capture_signup_terms_acceptance()'::regprocedure)) > 0,
  'signup trigger requires explicit acceptance of Terms v5'
);
SELECT ok(
  position('2026-12-28-v5' in pg_get_functiondef('public.accept_current_terms(text)'::regprocedure)) > 0,
  'acceptance RPC accepts Terms v5'
);
SELECT ok(
  position('2026-12-22-v3' in pg_get_functiondef('public.accept_current_terms(text)'::regprocedure)) = 0,
  'acceptance RPC no longer treats Terms v3 as current'
);
SELECT ok(
  position('2026-12-28-v5' in pg_get_functiondef('public.fkt_has_accepted_current_terms(text)'::regprocedure)) > 0,
  'terms guard checks acceptance of Terms v5'
);
SELECT ok(
  has_function_privilege('authenticated', 'public.accept_current_terms(text)', 'EXECUTE')
  AND has_function_privilege('authenticated', 'public.fkt_has_accepted_current_terms(text)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.accept_current_terms(text)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.fkt_has_accepted_current_terms(text)', 'EXECUTE'),
  'terms RPCs remain restricted to authenticated users'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'auth.users'::regclass
      AND tgname = 'capture_signup_terms_acceptance'
      AND NOT tgisinternal
  ),
  'signup acceptance trigger remains installed'
);

SELECT * FROM finish();
ROLLBACK;

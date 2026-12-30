CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(14);

SELECT ok(
  to_regprocedure('public.fkt_public_contact_rate_limit(text,text)') IS NOT NULL,
  'public contact rate limit RPC exists'
);
SELECT ok(
  NOT has_function_privilege('anon', 'public.fkt_public_contact_rate_limit(text,text)', 'EXECUTE'),
  'anonymous callers cannot execute the rate limit RPC'
);
SELECT ok(
  NOT has_function_privilege('authenticated', 'public.fkt_public_contact_rate_limit(text,text)', 'EXECUTE'),
  'authenticated callers cannot execute the rate limit RPC'
);
SELECT ok(
  has_function_privilege('service_role', 'public.fkt_public_contact_rate_limit(text,text)', 'EXECUTE'),
  'only the server service role can execute the rate limit RPC'
);

SELECT is(
  (SELECT allowed FROM public.fkt_public_contact_rate_limit('192.0.2.10', 'ip-limit-1@example.invalid')),
  true,
  'first request from an IP is allowed'
);
SELECT is(
  (SELECT allowed FROM public.fkt_public_contact_rate_limit('192.0.2.10', 'ip-limit-2@example.invalid')),
  true,
  'second request from the same IP is allowed'
);
SELECT is(
  (SELECT allowed FROM public.fkt_public_contact_rate_limit('192.0.2.10', 'ip-limit-3@example.invalid')),
  true,
  'third request from the same IP is allowed'
);
SELECT is(
  (SELECT allowed FROM public.fkt_public_contact_rate_limit('192.0.2.10', 'ip-limit-4@example.invalid')),
  true,
  'fourth request from the same IP is allowed'
);
SELECT is(
  (SELECT allowed FROM public.fkt_public_contact_rate_limit('192.0.2.10', 'ip-limit-5@example.invalid')),
  true,
  'fifth request from the same IP is allowed'
);
SELECT is(
  (SELECT allowed FROM public.fkt_public_contact_rate_limit('192.0.2.10', 'ip-limit-6@example.invalid')),
  false,
  'sixth request from the same IP is blocked'
);

SELECT is(
  (SELECT allowed FROM public.fkt_public_contact_rate_limit('192.0.2.20', 'email-limit@example.invalid')),
  true,
  'first request for an email from a new IP is allowed'
);
SELECT is(
  (SELECT allowed FROM public.fkt_public_contact_rate_limit('192.0.2.21', 'email-limit@example.invalid')),
  true,
  'second request for the same email is allowed'
);
SELECT is(
  (SELECT allowed FROM public.fkt_public_contact_rate_limit('192.0.2.22', 'email-limit@example.invalid')),
  true,
  'third request for the same email is allowed'
);
SELECT is(
  (SELECT allowed FROM public.fkt_public_contact_rate_limit('192.0.2.23', 'email-limit@example.invalid')),
  false,
  'fourth request for the same email is blocked'
);

SELECT * FROM finish();
ROLLBACK;

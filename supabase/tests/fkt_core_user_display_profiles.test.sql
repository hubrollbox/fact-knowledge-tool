-- FKT Core: user profile ownership and isolation.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(8);

INSERT INTO auth.users (id, aud, role, email, raw_user_meta_data, created_at, updated_at)
VALUES
  ('a1f00000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'profile-one@example.test', '{}'::jsonb, now(), now()),
  ('a1f00000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'profile-two@example.test', '{}'::jsonb, now(), now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

SELECT has_table('public', 'user_profiles', 'A tabela de perfis Core existe');
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.user_profiles'::regclass),
  'RLS está activa'
);
SELECT ok(
  has_table_privilege('authenticated', 'public.user_profiles', 'SELECT')
  AND has_table_privilege('authenticated', 'public.user_profiles', 'INSERT')
  AND has_table_privilege('authenticated', 'public.user_profiles', 'UPDATE')
  AND NOT has_table_privilege('anon', 'public.user_profiles', 'SELECT'),
  'Privilégios limitados a authenticated'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1f00000-0000-4000-8000-000000000001', true);
INSERT INTO public.user_profiles (user_id, display_name)
VALUES ('a1f00000-0000-4000-8000-000000000001', 'Utilizador Um');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1f00000-0000-4000-8000-000000000002', true);
SELECT is(
  (SELECT count(*)::integer FROM public.user_profiles),
  0,
  'Um utilizador não consegue consultar o perfil de outro'
);
SELECT throws_ok(
  $q$ INSERT INTO public.user_profiles (user_id, display_name)
      VALUES ('a1f00000-0000-4000-8000-000000000001', 'Tentativa indevida') $q$,
  '42501',
  NULL,
  'Um utilizador não consegue criar perfil em nome de outro'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1f00000-0000-4000-8000-000000000001', true);
UPDATE public.user_profiles SET display_name = 'Nome actualizado'
WHERE user_id = 'a1f00000-0000-4000-8000-000000000001';
SELECT is(
  (SELECT display_name FROM public.user_profiles WHERE user_id = 'a1f00000-0000-4000-8000-000000000001'),
  'Nome actualizado',
  'O utilizador consegue actualizar o próprio nome'
);
SELECT throws_ok(
  $q$ UPDATE public.user_profiles SET user_id = 'a1f00000-0000-4000-8000-000000000002'
      WHERE user_id = 'a1f00000-0000-4000-8000-000000000001' $q$,
  '42501',
  NULL,
  'O utilizador não consegue transferir o perfil para outra conta'
);
RESET ROLE;

SELECT throws_ok(
  $q$ INSERT INTO public.user_profiles (user_id, display_name)
      VALUES ('a1f00000-0000-4000-8000-000000000001', repeat('x', 121)) $q$,
  '23514',
  NULL,
  'O nome de apresentação tem limite de 120 caracteres'
);

SELECT * FROM finish();
ROLLBACK;

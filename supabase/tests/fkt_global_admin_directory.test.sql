-- Global Admin directory pagination and authorization contract.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at) VALUES
 ('a4900000-0000-4000-8000-000000000011','authenticated','authenticated','directory-page-1@example.test','{}'::jsonb,now(),now()),
 ('a4900000-0000-4000-8000-000000000012','authenticated','authenticated','directory-page-2@example.test','{}'::jsonb,now(),now()),
 ('a4900000-0000-4000-8000-000000000013','authenticated','authenticated','directory-page-3@example.test','{}'::jsonb,now(),now()),
 ('a4900000-0000-4000-8000-000000000014','authenticated','authenticated','directory-outsider@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');
UPDATE auth.users SET email_confirmed_at = now() WHERE id = 'a4900000-0000-4000-8000-000000000011';

INSERT INTO public.fkt_global_admins (user_id,created_by,note)
VALUES ('a4900000-0000-4000-8000-000000000011','a4900000-0000-4000-8000-000000000011','pgTAP directory test');

SELECT plan(8);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_proc WHERE oid = 'private.fkt_global_admin_directory(integer,integer,text,integer,integer,text)'::regprocedure),
  'A função privada de directório paginado existe'
);

SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid = 'private.fkt_global_admin_directory(integer,integer,text,integer,integer,text)'::regprocedure)
  AND NOT (SELECT prosecdef FROM pg_proc WHERE oid = 'public.fkt_global_admin_directory(integer,integer,text,integer,integer,text)'::regprocedure),
  'A leitura privilegiada está isolada numa função privada SECURITY DEFINER'
);

SELECT ok(
  has_function_privilege('authenticated', 'public.fkt_global_admin_directory(integer,integer,text,integer,integer,text)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.fkt_global_admin_directory(integer,integer,text,integer,integer,text)', 'EXECUTE'),
  'A RPC está disponível apenas a sessões autenticadas'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a4900000-0000-4000-8000-000000000014',true);
SELECT set_config('request.jwt.claims','{"sub":"a4900000-0000-4000-8000-000000000014","role":"authenticated"}',true);
SELECT throws_ok(
  $$select public.fkt_global_admin_directory(1,0,'directory-page-',1,0,null)$$,
  '42501',
  'Acesso reservado ao Administrador Global',
  'Um utilizador autenticado comum não consulta o directório global'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a4900000-0000-4000-8000-000000000011',true);
SELECT set_config('request.jwt.claims','{"sub":"a4900000-0000-4000-8000-000000000011","role":"authenticated"}',true);

SELECT is(
  jsonb_array_length(public.fkt_global_admin_directory(1,0,'directory-page-',1,0,'no-match')->'users'),
  1,
  'A primeira página devolve apenas um utilizador'
);

SELECT is(
  (public.fkt_global_admin_directory(1,0,'directory-page-',1,0,'no-match')->>'users_total')::integer,
  3,
  'A contagem total respeita o filtro e não o limite da página'
);

SELECT isnt(
  public.fkt_global_admin_directory(1,0,'directory-page-',1,0,'no-match')->'users'->0->>'user_id',
  public.fkt_global_admin_directory(1,1,'directory-page-',1,0,'no-match')->'users'->0->>'user_id',
  'A página seguinte devolve um registo diferente'
);

SELECT throws_ok(
  $$select public.fkt_global_admin_directory(101,0,null,1,0,null)$$,
  '22023',
  'Parâmetros de paginação inválidos',
  'A RPC rejeita limites superiores ao máximo permitido'
);
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;

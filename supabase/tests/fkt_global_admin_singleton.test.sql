-- FKT Core: singleton Global Admin enforcement.
-- Local/CI only. Fixtures are rolled back.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;

INSERT INTO auth.users (id, aud, role, email, created_at, updated_at)
VALUES
  ('f5760000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'global-admin-one@example.test', now(), now()),
  ('f5760000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'global-admin-two@example.test', now(), now());

SELECT plan(4);

SELECT ok(
  to_regclass('public.fkt_global_admins_singleton_idx') IS NOT NULL,
  'Existe índice único que limita a Administração Global a uma conta'
);

SELECT lives_ok(
  $test$INSERT INTO public.fkt_global_admins (user_id, note)
    VALUES ('f5760000-0000-4000-8000-000000000001', 'Fixture do teste de conta única')$test$,
  'A primeira conta Global Admin pode ser registada'
);

SELECT throws_ok(
  $test$INSERT INTO public.fkt_global_admins (user_id, note)
    VALUES ('f5760000-0000-4000-8000-000000000002', 'Segunda conta não permitida')$test$,
  '23505',
  NULL,
  'A BD rejeita uma segunda conta Global Admin'
);

SELECT ok(
  to_regprocedure('public.fkt_global_admin_add(text,text)') IS NULL
  AND to_regprocedure('public.fkt_global_admin_remove(text,text)') IS NULL
  AND to_regprocedure('private.fkt_global_admin_add(text,text)') IS NULL
  AND to_regprocedure('private.fkt_global_admin_remove(text,text)') IS NULL,
  'As RPCs normais de adicionar/remover Administradores Globais não existem'
);

SELECT * FROM finish();
ROLLBACK;

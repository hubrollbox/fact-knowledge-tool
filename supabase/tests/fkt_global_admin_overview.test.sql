-- FKT Global Admin read-only overview security contract.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at) VALUES
 ('a4900000-0000-4000-8000-000000000001','authenticated','authenticated','global-admin-overview@example.test','{}'::jsonb,now(),now()),
 ('a4900000-0000-4000-8000-000000000002','authenticated','authenticated','ordinary-overview@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');
UPDATE auth.users SET email_confirmed_at = now() WHERE id = 'a4900000-0000-4000-8000-000000000001';

INSERT INTO public.fkt_global_admins (user_id,created_by,note)
VALUES ('a4900000-0000-4000-8000-000000000001','a4900000-0000-4000-8000-000000000001','pgTAP overview test');

SELECT plan(7);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_proc WHERE oid = 'private.fkt_global_admin_overview()'::regprocedure),
  'A função privada de resumo global existe'
);

SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid = 'private.fkt_global_admin_overview()'::regprocedure)
  AND NOT (SELECT prosecdef FROM pg_proc WHERE oid = 'public.fkt_global_admin_overview()'::regprocedure),
  'A leitura privilegiada está isolada numa função privada SECURITY DEFINER'
);

SELECT ok(
  has_function_privilege('authenticated', 'public.fkt_global_admin_overview()', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.fkt_global_admin_overview()', 'EXECUTE'),
  'A RPC está disponível apenas a sessões autenticadas'
);

SELECT ok(
  NOT has_table_privilege('authenticated', 'auth.users', 'SELECT')
  AND (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.workspaces'::regclass)
  AND (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.workspace_members'::regclass),
  'Os emails não ficam expostos por SELECT directo em auth.users e as tabelas de workspace mantêm RLS'
);

SELECT ok(
  (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid = 'private.fkt_global_admin_overview()'::regprocedure)
  AND (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid = 'public.fkt_global_admin_overview()'::regprocedure),
  'As funções fixam um search_path vazio'
);


SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a4900000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a4900000-0000-4000-8000-000000000002","role":"authenticated"}',true);
SELECT throws_ok(
  'select public.fkt_global_admin_overview()',
  '42501',
  'Acesso reservado ao Administrador Global',
  'Um utilizador autenticado comum não consulta a visão global'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a4900000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a4900000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT ok(
  (public.fkt_global_admin_overview()->'users') @> '[{"email":"ordinary-overview@example.test"}]'::jsonb,
  'O Administrador Global autorizado consulta metadados das contas'
);
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;

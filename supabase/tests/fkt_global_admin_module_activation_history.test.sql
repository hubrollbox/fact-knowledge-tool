CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(7);

SELECT has_function('public', 'fkt_global_admin_module_activation_history',
  ARRAY[]::text[], 'RPC administrativa de histórico de pedidos existe');

SELECT ok(
  has_function_privilege('authenticated', 'public.fkt_global_admin_module_activation_history()', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.fkt_global_admin_module_activation_history()', 'EXECUTE')
  AND NOT EXISTS (
    SELECT 1
    FROM aclexplode((
      SELECT coalesce(proacl, acldefault('f', proowner))
      FROM pg_proc
      WHERE oid = 'public.fkt_global_admin_module_activation_history()'::regprocedure
    )) AS privilege
    WHERE privilege.grantee = 0
      AND privilege.privilege_type = 'EXECUTE'
  ),
  'A RPC só pode ser executada por utilizadores autenticados'
);

SELECT ok(
  (SELECT prosecdef FROM pg_proc
   WHERE oid = 'public.fkt_global_admin_module_activation_history()'::regprocedure),
  'A RPC executa com privilégios controlados de SECURITY DEFINER'
);

SELECT ok(
  (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc
   WHERE oid = 'public.fkt_global_admin_module_activation_history()'::regprocedure),
  'A RPC fixa um search_path vazio'
);

SELECT ok(
  position('auth.uid()' in pg_get_functiondef('public.fkt_global_admin_module_activation_history()'::regprocedure)) > 0
  AND position('private.is_fkt_global_admin()' in pg_get_functiondef('public.fkt_global_admin_module_activation_history()'::regprocedure)) > 0,
  'O acesso ao histórico exige sessão autenticada e Administrador Global'
);

SELECT ok(
  position('reviewed_by_email' in pg_get_functiondef('public.fkt_global_admin_module_activation_history()'::regprocedure)) > 0
  AND position('review_note' in pg_get_functiondef('public.fkt_global_admin_module_activation_history()'::regprocedure)) > 0
  AND position('r.status IN (''approved'', ''rejected'')' in pg_get_functiondef('public.fkt_global_admin_module_activation_history()'::regprocedure)) > 0,
  'O histórico devolve o decisor, a nota e apenas decisões concluídas'
);

INSERT INTO auth.users (id, aud, role, email, raw_user_meta_data, created_at, updated_at)
VALUES (
  'a8770000-0000-4000-8000-000000000001',
  'authenticated',
  'authenticated',
  'activation-history-outsider@example.test',
  '{}'::jsonb,
  now(),
  now()
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a8770000-0000-4000-8000-000000000001', true);
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"a8770000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);

SELECT throws_ok(
  $test$ SELECT * FROM public.fkt_global_admin_module_activation_history() $test$,
  '42501',
  'Acesso reservado ao Administrador Global',
  'Uma conta autenticada sem privilégios de Administrador Global não consulta o histórico'
);

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(2);

SELECT has_function('public', 'fkt_global_admin_module_activation_history',
  ARRAY[]::text[], 'RPC administrativa de histórico de pedidos existe');

SELECT ok(
  position('private.is_fkt_global_admin()' in pg_get_functiondef('public.fkt_global_admin_module_activation_history()'::regprocedure)) > 0
  AND position('reviewed_by_email' in pg_get_functiondef('public.fkt_global_admin_module_activation_history()'::regprocedure)) > 0
  AND position('review_note' in pg_get_functiondef('public.fkt_global_admin_module_activation_history()'::regprocedure)) > 0,
  'O histórico exige Administrador Global e devolve os dados da decisão'
);

SELECT * FROM finish();
ROLLBACK;

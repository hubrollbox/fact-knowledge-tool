CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(12);

SELECT has_table('public', 'workspace_module_activation_requests',
  'A tabela de pedidos de activação existe');

SELECT has_function('public', 'fkt_request_module_activation',
  ARRAY['uuid', 'text', 'text'], 'RPC de pedido de activação existe');

SELECT has_function('public', 'fkt_global_admin_module_activation_requests',
  ARRAY[]::text[], 'RPC administrativa de listagem existe');
SELECT has_function('public', 'fkt_workspace_module_activation_requests',
  ARRAY['uuid'], 'RPC de consulta dos pedidos do próprio workspace existe');

SELECT ok(
  NOT has_table_privilege('authenticated', 'public.workspace_module_activation_requests', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public.workspace_module_activation_requests', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public.workspace_module_activation_requests', 'DELETE'),
  'Os utilizadores não podem inserir, alterar ou eliminar pedidos directamente na tabela'
);

SELECT has_function('public', 'fkt_global_admin_process_module_activation_request',
  ARRAY['uuid', 'text', 'text'], 'RPC administrativa de decisão existe');

SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.workspace_module_activation_requests'::regclass),
  'A tabela tem RLS activa'
);

SELECT ok(
  has_function_privilege('authenticated', 'public.fkt_request_module_activation(uuid,text,text)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.fkt_request_module_activation(uuid,text,text)', 'EXECUTE'),
  'A criação de pedidos exige autenticação'
);

SELECT ok(
  position('private.workspace_is_owner(_workspace_id)' in pg_get_functiondef('public.fkt_request_module_activation(uuid,text,text)'::regprocedure)) > 0,
  'A criação de pedidos exige titularidade do workspace no servidor'
);

SELECT ok(
  position('private.is_fkt_global_admin()' in pg_get_functiondef('public.fkt_global_admin_process_module_activation_request(uuid,text,text)'::regprocedure)) > 0,
  'A decisão do pedido exige Administrador Global'
);

SELECT ok(
  position('private.fkt_global_admin_activate_module' in pg_get_functiondef('public.fkt_global_admin_process_module_activation_request(uuid,text,text)'::regprocedure)) > 0,
  'A aprovação usa o fluxo de activação administrativa já existente'
);

SELECT ok(
  position('''obras'', ''inspect'', ''perito'', ''juridico'', ''canil''' in pg_get_functiondef('public.fkt_request_module_activation(uuid,text,text)'::regprocedure)) > 0,
  'A lista de pedidos coincide com os cinco módulos tecnicamente activáveis'
);

SELECT * FROM finish();
ROLLBACK;

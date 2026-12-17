-- Issue #603: unified Global Admin audit timeline is restricted and sanitised.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(8);

SELECT has_function(
  'public', 'fkt_global_admin_audit_timeline', ARRAY[]::text[],
  'Existe uma RPC para consultar a linha temporal administrativa unificada.'
);

SELECT ok(
  (SELECT prosecdef FROM pg_proc
   WHERE oid = 'public.fkt_global_admin_audit_timeline()'::regprocedure),
  'A RPC executa com privilégios controlados do servidor.'
);

SELECT ok(
  has_function_privilege('authenticated', 'public.fkt_global_admin_audit_timeline()', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.fkt_global_admin_audit_timeline()', 'EXECUTE')
  AND NOT EXISTS (\n    SELECT 1\n    FROM aclexplode((SELECT proacl FROM pg_proc WHERE oid = 'public.fkt_global_admin_audit_timeline()'::regprocedure)) acl\n    WHERE acl.grantee = 0 AND acl.privilege_type = 'EXECUTE'\n  ),
  'A RPC só é executável por sessões autenticadas.'
);

SELECT ok(
  position('private.is_fkt_global_admin' in pg_get_functiondef('public.fkt_global_admin_audit_timeline()'::regprocedure)) > 0,
  'A RPC valida explicitamente a identidade de Administrador Global.'
);

SELECT ok(
  position('private.fkt_global_admin_workspace_audit' in pg_get_functiondef('public.fkt_global_admin_audit_timeline()'::regprocedure)) > 0
  AND position('public.fkt_account_approval_audit' in pg_get_functiondef('public.fkt_global_admin_audit_timeline()'::regprocedure)) > 0
  AND position('public.fkt_global_admin_module_audit' in pg_get_functiondef('public.fkt_global_admin_audit_timeline()'::regprocedure)) > 0
  AND position('public.fkt_global_admin_module_activation_history()' in pg_get_functiondef('public.fkt_global_admin_audit_timeline()'::regprocedure)) > 0
  AND position('private.workspace_core_trial_audit' in pg_get_functiondef('public.fkt_global_admin_audit_timeline()'::regprocedure)) > 0
  AND position('public.obras_taxas_iva_audit' in pg_get_functiondef('public.fkt_global_admin_audit_timeline()'::regprocedure)) > 0,
  'A linha temporal agrega as fontes administrativas existentes, incluindo decisões de pedidos de módulos.'
);

SELECT ok(
  position('old_data' in pg_get_functiondef('public.fkt_global_admin_audit_timeline()'::regprocedure)) = 0
  AND position('new_data' in pg_get_functiondef('public.fkt_global_admin_audit_timeline()'::regprocedure)) = 0
  AND position('access_token' in pg_get_functiondef('public.fkt_global_admin_audit_timeline()'::regprocedure)) = 0
  AND position('refresh_token' in pg_get_functiondef('public.fkt_global_admin_audit_timeline()'::regprocedure)) = 0,
  'A RPC não expõe snapshots de registos nem credenciais.'
);

SELECT ok(
  position('ORDER BY events.created_at DESC' in pg_get_functiondef('public.fkt_global_admin_audit_timeline()'::regprocedure)) > 0
  AND position('LIMIT 100' in pg_get_functiondef('public.fkt_global_admin_audit_timeline()'::regprocedure)) > 0,
  'A linha temporal está ordenada e limitada às 100 entradas mais recentes.'
);

SELECT ok(
  position('Acesso reservado ao Administrador Global' in pg_get_functiondef('public.fkt_global_admin_audit_timeline()'::regprocedure)) > 0,
  'A chamada sem autorização global falha de forma explícita.'
);

SELECT * FROM finish();
ROLLBACK;

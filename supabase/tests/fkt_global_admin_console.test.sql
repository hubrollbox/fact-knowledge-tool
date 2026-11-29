-- FKT Global Admin console: structural security contract.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(7);

SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.fkt_global_admin_audit'::regclass),
  'RLS está activa no histórico administrativo'
);

SELECT ok(
  has_table_privilege('authenticated', 'public.fkt_global_admin_audit', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'public.fkt_global_admin_audit', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public.fkt_global_admin_audit', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public.fkt_global_admin_audit', 'DELETE')
  AND NOT has_table_privilege('anon', 'public.fkt_global_admin_audit', 'SELECT'),
  'O histórico é apenas de leitura para authenticated e inacessível a anon'
);

SELECT ok(
  has_function_privilege('authenticated', 'public.fkt_global_admin_list()', 'EXECUTE')
  AND has_function_privilege('authenticated', 'public.fkt_global_admin_audit_list()', 'EXECUTE')
  AND has_function_privilege('authenticated', 'public.fkt_global_admin_add(text,text)', 'EXECUTE')
  AND has_function_privilege('authenticated', 'public.fkt_global_admin_remove(text,text)', 'EXECUTE'),
  'As RPCs de administração estão disponíveis a utilizadores autenticados'
);

SELECT ok(
  NOT has_function_privilege('anon', 'public.fkt_global_admin_list()', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.fkt_global_admin_audit_list()', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.fkt_global_admin_add(text,text)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.fkt_global_admin_remove(text,text)', 'EXECUTE'),
  'As RPCs administrativas não estão disponíveis a anon'
);

SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid = 'private.fkt_global_admin_add(text,text)'::regprocedure)
  AND (SELECT prosecdef FROM pg_proc WHERE oid = 'private.fkt_global_admin_remove(text,text)'::regprocedure)
  AND NOT (SELECT prosecdef FROM pg_proc WHERE oid = 'public.fkt_global_admin_add(text,text)'::regprocedure)
  AND NOT (SELECT prosecdef FROM pg_proc WHERE oid = 'public.fkt_global_admin_remove(text,text)'::regprocedure),
  'As operações privilegiadas ficam no schema privado e as RPCs públicas são invoker'
);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'fkt_global_admin_audit' AND cmd = 'SELECT'),
  'O histórico tem policy de leitura protegida'
);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_proc WHERE oid = 'private.fkt_global_admin_remove(text,text)'::regprocedure),
  'A operação de remoção protegida contra eliminação do último administrador está instalada'
);

SELECT * FROM finish();
ROLLBACK;

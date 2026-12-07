-- FKT Global Admin console: structural security contract for the single-admin model.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(8);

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
  AND has_function_privilege('authenticated', 'public.fkt_global_admin_audit_list()', 'EXECUTE'),
  'As RPCs de consulta administrativa estão disponíveis a utilizadores autenticados'
);

SELECT ok(
  NOT has_function_privilege('anon', 'public.fkt_global_admin_list()', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.fkt_global_admin_audit_list()', 'EXECUTE'),
  'As RPCs de consulta administrativa não estão disponíveis a anon'
);

SELECT ok(
  to_regprocedure('public.fkt_global_admin_add(text,text)') IS NULL
  AND to_regprocedure('public.fkt_global_admin_remove(text,text)') IS NULL
  AND to_regprocedure('private.fkt_global_admin_add(text,text)') IS NULL
  AND to_regprocedure('private.fkt_global_admin_remove(text,text)') IS NULL,
  'Não existem RPCs normais para adicionar ou remover Administradores Globais'
);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'fkt_global_admin_audit' AND cmd = 'SELECT'),
  'O histórico tem policy de leitura protegida'
);

SELECT ok(
  to_regclass('public.fkt_global_admins_singleton_idx') IS NOT NULL
  AND (SELECT relrowsecurity FROM pg_class WHERE oid='public.fkt_global_admins'::regclass),
  'O registo de Administradores Globais tem RLS e índice de unicidade'
);

SELECT ok(
  has_table_privilege('authenticated', 'public.fkt_global_admins', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'public.fkt_global_admins', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public.fkt_global_admins', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public.fkt_global_admins', 'DELETE')
  AND NOT has_table_privilege('anon', 'public.fkt_global_admins', 'SELECT'),
  'A conta global é apenas de leitura para authenticated e não pode ser alterada pela aplicação'
);

SELECT * FROM finish();
ROLLBACK;

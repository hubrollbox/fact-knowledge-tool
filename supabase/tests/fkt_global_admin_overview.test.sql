-- FKT Global Admin read-only overview security contract.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(5);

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
  AND NOT has_table_privilege('authenticated', 'public.workspaces', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'public.workspace_members', 'SELECT'),
  'A vista global não exige exposição directa das tabelas sensíveis'
);

SELECT ok(
  (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid = 'private.fkt_global_admin_overview()'::regprocedure)
  AND (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid = 'public.fkt_global_admin_overview()'::regprocedure),
  'As funções fixam um search_path vazio'
);

SELECT * FROM finish();
ROLLBACK;

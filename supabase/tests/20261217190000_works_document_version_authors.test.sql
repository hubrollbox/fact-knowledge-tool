-- Autoria das revisões: contrato e superfície de execução.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(5);

SELECT has_function(
  'public',
  'works_list_document_version_authors',
  ARRAY['uuid','uuid'],
  'A função de autoria das versões existe'
);
SELECT ok(
  pg_get_function_result('public.works_list_document_version_authors(uuid,uuid)'::regprocedure)
    = 'TABLE(version_id uuid, display_name text)',
  'A função devolve apenas o identificador da versão e o nome de apresentação'
);
SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid = 'public.works_list_document_version_authors(uuid,uuid)'::regprocedure),
  'A função aplica autorização explícita antes de consultar perfis'
);
SELECT ok(
  has_function_privilege('authenticated', 'public.works_list_document_version_authors(uuid,uuid)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.works_list_document_version_authors(uuid,uuid)', 'EXECUTE'),
  'A execução está limitada a utilizadores autenticados'
);

SELECT ok(
  pg_get_functiondef('public.works_list_document_version_authors(uuid,uuid)'::regprocedure)
    LIKE '%private.obras_can_read%'
    AND pg_get_functiondef('public.works_list_document_version_authors(uuid,uuid)'::regprocedure)
    NOT LIKE '%private.workspace_can_read%',
  'A RPC exige autorização efectiva do módulo Works'
);

SELECT * FROM finish();
ROLLBACK;

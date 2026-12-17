BEGIN;
SELECT plan(5);

-- Testa as invariantes estruturais do versionamento de desenhos.
SELECT has_column('public', 'obras_documentos', 'codigo_desenho',
  'O arquivo documental suporta código próprio de desenho.');
SELECT has_column('public', 'obras_documento_versoes', 'revisao',
  'Cada versão pode identificar a revisão do desenho.');
SELECT has_index('public', 'obras_documento_versoes',
  'obras_documento_versoes_documento_idx',
  'O histórico tem índice por documento e número de versão.');

SELECT has_function('public', 'create_obras_documento_versao',
  ARRAY['uuid', 'text', 'text', 'text', 'bigint', 'text', 'text'],
  'A RPC de criação de versões aceita a revisão do desenho.');

SELECT ok(
  (SELECT prosecdef = false FROM pg_proc
   WHERE oid = 'public.create_obras_documento_versao(uuid,text,text,text,bigint,text,text)'::regprocedure),
  'A RPC mantém SECURITY INVOKER.'
);


ROLLBACK;

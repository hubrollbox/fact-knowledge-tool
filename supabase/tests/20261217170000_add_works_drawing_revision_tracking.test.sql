BEGIN;
SELECT plan(8);

-- Testa as invariantes estruturais do versionamento de desenhos.
SELECT has_column('public', 'obras_documentos', 'codigo_desenho',
  'O arquivo documental suporta código próprio de desenho.');
SELECT has_column('public', 'obras_documento_versoes', 'revisao',
  'Cada versão pode identificar a revisão do desenho.');
SELECT has_column('public', 'obras_documento_versoes', 'is_current',
  'Cada versão regista se está em vigor.');

SELECT has_trigger('public', 'obras_documento_versoes', 'obras_documento_versoes_set_current',
  'A nova versão substitui a anterior sem conceder UPDATE directo aos utilizadores.');

SELECT has_index('public', 'obras_documento_versoes',
  'obras_documento_versoes_one_current_idx',
  'Existe índice único parcial para uma única versão em vigor por documento.');

SELECT has_function('public', 'create_obras_documento_versao',
  ARRAY['uuid', 'text', 'text', 'text', 'bigint', 'text', 'text'],
  'A RPC de criação de versões aceita a revisão do desenho.');

SELECT ok(
  (SELECT prosecdef = false FROM pg_proc
   WHERE oid = 'public.create_obras_documento_versao(uuid,text,text,text,bigint,text,text)'::regprocedure),
  'A RPC mantém SECURITY INVOKER.'
);

SELECT ok(
  (SELECT prosecdef = true FROM pg_proc
   WHERE oid = 'private.set_obras_documento_current_version()'::regprocedure),
  'O trigger usa SECURITY DEFINER apenas para alternar a versão em vigor sob validação de workspace.'
);

ROLLBACK;

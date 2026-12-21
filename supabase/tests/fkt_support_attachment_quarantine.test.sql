CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(4);
SELECT ok(NOT has_table_privilege('authenticated','public.fkt_support_attachments','INSERT'),
  'O cliente não pode inserir metadados de anexos de suporte');
SELECT ok(EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='fkt_support_attachments'
  AND policyname='fkt_support_attachments_insert' IS NULL),
  'Policy antiga de INSERT de metadados foi removida');
SELECT ok(EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects'
  AND policyname='fkt_support_files_insert' AND with_check LIKE '%false%'),
  'Upload directo para o bucket de suporte está bloqueado');
SELECT ok((SELECT count(*)=1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects'
  AND policyname='fkt_support_files_read'),
  'Policy de leitura privada dos anexos foi preservada');
SELECT * FROM finish();
ROLLBACK;

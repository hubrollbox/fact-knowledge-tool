CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(5);
SELECT ok(NOT has_table_privilege('authenticated','public.fkt_support_attachments','INSERT'),
  'O cliente não pode inserir metadados de anexos de suporte');
SELECT ok(NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='fkt_support_attachments'
  AND policyname='fkt_support_attachments_insert'),
  'Policy antiga de INSERT de metadados foi removida');
SELECT ok(EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects'
  AND policyname='fkt_support_files_insert' AND with_check LIKE '%false%'),
  'Upload directo para o bucket de suporte está bloqueado');
SELECT ok((SELECT count(*)=1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects'
  AND policyname='fkt_support_files_read'),
  'Policy de leitura privada dos anexos foi preservada');
SELECT ok((SELECT count(*)=7 FROM information_schema.columns WHERE table_schema='public'
  AND table_name='fkt_support_attachments' AND column_name IN
  ('security_status','checksum_sha256','scan_sha256','scan_engine','scan_engine_version','scan_signature_version','scanned_at')),
  'Metadados de integridade e versão do scanner ficam registados');
SELECT * FROM finish();
ROLLBACK;

-- Personal dossier document uploads must pass through the antimalware Edge Function.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

SELECT plan(6);

SELECT ok(
  EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='documentos' AND column_name='security_status')
  AND EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='documentos' AND column_name='checksum_sha256')
  AND EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='documentos' AND column_name='scan_sha256')
  AND EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='documentos' AND column_name='scanned_at'),
  'Metadados de segurança e análise existem nos documentos de dossier'
);

SELECT ok(
  (SELECT column_default LIKE '%legacy%' FROM information_schema.columns
   WHERE table_schema='public' AND table_name='documentos' AND column_name='security_status'),
  'Documentos anteriores ficam classificados como legacy por omissão'
);

SELECT ok(
  EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects'
    AND policyname='fkt_dossier_documents_upload' AND with_check LIKE '%false%'),
  'Upload directo autenticado para o bucket documentos está bloqueado'
);

SELECT ok(
  EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='documentos'
    AND policyname='fkt_dossier_documents_insert_metadata_only'
    AND with_check LIKE '%storage_path IS NULL%'),
  'O cliente só pode criar metadados sem ficheiro'
);

SELECT ok(
  NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='documentos'
    AND policyname IN ('Users manage own documentos','via_processo','via_dossier')),
  'Policies antigas de INSERT geral foram removidas'
);

SELECT ok(
  EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='documentos'
    AND policyname='fkt_dossier_documents_select')
  AND EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='documentos'
    AND policyname='fkt_dossier_documents_delete'),
  'Consulta e eliminação continuam limitadas ao titular do dossier'
);

SELECT * FROM finish();
ROLLBACK;

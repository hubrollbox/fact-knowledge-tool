-- Inspect receiving evidence: typed links to receipt headers and item temperatures.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(9);

SELECT ok(
  EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='inspect_record_evidence' AND column_name='receipt_id')
  AND EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='inspect_record_evidence' AND column_name='receipt_item_id'),
  'Tabela comum inclui ligações tipadas a recepção e artigo'
);

SELECT ok(
  (SELECT pg_get_constraintdef(oid) LIKE '%receipt_item%'
   FROM pg_constraint WHERE conrelid='public.inspect_record_evidence'::regclass AND conname='inspect_record_evidence_record_kind_check'),
  'Discriminador de origem admite recepção e artigo'
);

SELECT ok(
  EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_record_evidence'::regclass AND conname='inspect_record_evidence_receipt_fk')
  AND EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_record_evidence'::regclass AND conname='inspect_record_evidence_receipt_item_fk'),
  'Ligações usam FKs compostas por organização e estabelecimento'
);

SELECT ok(
  (SELECT pg_get_constraintdef(oid) LIKE '%receipt%'
   FROM pg_constraint WHERE conrelid='public.inspect_record_evidence'::regclass AND conname='inspect_record_evidence_scope_check'),
  'Restrição de âmbito admite as duas novas origens tipadas'
);

SELECT ok(
  (SELECT pg_get_functiondef('private.inspect_can_access_record_evidence(text,uuid)'::regprocedure) LIKE '%inspect_receipts%'
    AND pg_get_functiondef('private.inspect_can_access_record_evidence(text,uuid)'::regprocedure) LIKE '%inspect_receipt_items%'),
  'Autorização valida o autor e o estabelecimento da recepção/artigo'
);

SELECT ok(
  (SELECT pg_get_functiondef('public.inspect_register_record_evidence(text,uuid,text,text,text,bigint)'::regprocedure) LIKE '%receipt_item%'
    AND pg_get_functiondef('public.inspect_register_record_evidence(text,uuid,text,text,text,bigint)'::regprocedure) LIKE '%receipt_id%'),
  'RPC regista anexos de cabeçalho e artigo de recepção'
);

SELECT ok(
  EXISTS(SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='inspect_record_evidence_receipt_idx')
  AND EXISTS(SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='inspect_record_evidence_receipt_item_idx'),
  'Índices cobrem as duas novas relações'
);

SELECT ok(
  EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='inspect_evidencias_read_linked'),
  'Leitura Storage continua limitada a evidências ligadas e autorizadas'
);

SELECT ok(
  NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='inspect_evidencias_upload'),
  'Upload directo continua bloqueado; usa-se a Edge Function validada'
);

SELECT * FROM finish();
ROLLBACK;

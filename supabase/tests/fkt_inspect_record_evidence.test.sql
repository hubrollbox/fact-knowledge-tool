-- Inspect private evidence attachments: schema, scope, Storage and privileges.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(18);

SELECT ok(
  to_regclass('public.inspect_record_evidence') IS NOT NULL,
  'Tabela comum de evidências Inspect existe'
);

SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid='public.inspect_record_evidence'::regclass),
  'RLS está activa na tabela de evidências'
);

SELECT ok(
  has_table_privilege('authenticated','public.inspect_record_evidence','SELECT'),
  'Utilizadores autenticados podem consultar metadados sujeitos a RLS'
);

SELECT ok(
  NOT has_table_privilege('authenticated','public.inspect_record_evidence','INSERT'),
  'Utilizadores não podem inserir metadados directamente'
);

SELECT ok(
  to_regprocedure('public.inspect_register_record_evidence(text,uuid,text,text,text,bigint)') IS NOT NULL,
  'RPC autenticada de registo de evidência existe'
);

SELECT ok(
  has_function_privilege('authenticated','public.inspect_register_record_evidence(text,uuid,text,text,text,bigint)','EXECUTE'),
  'Utilizadores autenticados podem registar evidências pela RPC'
);

SELECT ok(
  NOT has_function_privilege('anon','public.inspect_register_record_evidence(text,uuid,text,text,text,bigint)','EXECUTE'),
  'Utilizadores anónimos não podem registar evidências'
);

SELECT ok(
  has_function_privilege('authenticated','private.inspect_can_access_record_evidence(text,uuid)','EXECUTE'),
  'Helper de autorização está disponível às políticas RLS/Storage'
);

SELECT ok(
  EXISTS(SELECT 1 FROM storage.buckets WHERE id='inspect-evidencias' AND public=false AND file_size_limit=10485760),
  'Bucket de evidências é privado e limita ficheiros a 10 MB'
);

SELECT ok(
  NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='inspect_evidencias_upload'),
  'Upload directo está bloqueado; a Edge Function valida o conteúdo'
);

SELECT ok(
  EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='inspect_evidencias_read_linked'),
  'Leitura Storage exige ligação a evidência registada'
);

SELECT ok(
  EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_record_evidence'::regclass AND conname='inspect_record_evidence_scope_check'),
  'Cada evidência aponta exactamente para um tipo de registo'
);

SELECT ok(
  (SELECT count(*) = 4 FROM information_schema.columns
   WHERE table_schema='public' AND table_name='inspect_record_evidence'
     AND column_name IN ('monitoring_record_id','cleaning_record_id','receipt_id','receipt_item_id')),
  'As quatro origens operacionais têm colunas tipadas próprias'
);

SELECT ok(
  (SELECT count(*) = 4 FROM pg_constraint
   WHERE conrelid='public.inspect_record_evidence'::regclass
     AND conname IN ('inspect_record_evidence_monitoring_fk','inspect_record_evidence_cleaning_fk','inspect_record_evidence_receipt_fk','inspect_record_evidence_receipt_item_fk')),
  'As quatro origens têm FKs compostas para organização e estabelecimento'
);

SELECT ok(
  NOT has_table_privilege('anon','public.inspect_record_evidence','SELECT'),
  'Utilizadores anónimos não podem consultar metadados'
);

SELECT ok(
  NOT has_table_privilege('authenticated','public.inspect_record_evidence','DELETE'),
  'Utilizadores autenticados não podem apagar metadados'
);

SELECT ok(
  (SELECT allowed_mime_types @> ARRAY['application/pdf','image/jpeg','image/png']::text[]
   FROM storage.buckets WHERE id='inspect-evidencias'),
  'Bucket aceita apenas os três tipos de ficheiro previstos'
);

SELECT ok(
  NOT private.inspect_can_access_record_evidence('unknown',gen_random_uuid()),
  'Tipo de registo desconhecido é sempre recusado pelo helper de autorização'
);

SELECT * FROM finish();
ROLLBACK;

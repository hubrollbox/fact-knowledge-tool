-- Inspect private evidence attachments: schema, scope, Storage and privileges.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(13);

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
  EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='inspect_evidencias_upload'),
  'Upload Storage tem política própria'
);

SELECT ok(
  EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='inspect_evidencias_read_linked'),
  'Leitura Storage exige ligação a evidência registada'
);

SELECT ok(
  EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='inspect_evidencias_delete_unlinked_own'),
  'Só se permite apagar objectos próprios ainda não ligados a registos'
);

SELECT ok(
  EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_record_evidence'::regclass AND conname='inspect_record_evidence_scope_check'),
  'Cada evidência aponta exactamente para um tipo de registo'
);

SELECT * FROM finish();
ROLLBACK;

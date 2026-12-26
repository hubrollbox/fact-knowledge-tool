-- FKT Finance: private documents and explicit document capabilities.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('f9100000-0000-4000-8000-000000000001','authenticated','authenticated','finance-doc-owner@example.test','{}'::jsonb,now(),now()),
 ('f9100000-0000-4000-8000-000000000002','authenticated','authenticated','finance-doc-member@example.test','{}'::jsonb,now(),now());

INSERT INTO public.fkt_account_approvals(user_id,status,reviewed_at,reviewed_by,review_note)
VALUES
 ('f9100000-0000-4000-8000-000000000001','pending',NULL,NULL,NULL),
 ('f9100000-0000-4000-8000-000000000002','approved',now(),'f9100000-0000-4000-8000-000000000001','pgTAP')
ON CONFLICT(user_id) DO UPDATE SET status=EXCLUDED.status,
  reviewed_at=EXCLUDED.reviewed_at,reviewed_by=EXCLUDED.reviewed_by,review_note=EXCLUDED.review_note;

INSERT INTO public.workspaces(id,user_id,modulo,name)
VALUES ('f9200000-0000-4000-8000-000000000001','f9100000-0000-4000-8000-000000000001','obras','Finance documents test');

INSERT INTO public.workspace_members(workspace_id,user_id,role)
VALUES ('f9200000-0000-4000-8000-000000000001','f9100000-0000-4000-8000-000000000002','viewer');

SELECT plan(18);
SELECT ok(to_regprocedure('public.fkt_vault_can_upload_finance_document(uuid,text,uuid)') IS NOT NULL,
  'Finance upload authorization preflight exists');
SELECT ok(has_function_privilege('authenticated','public.fkt_vault_can_upload_finance_document(uuid,text,uuid)','EXECUTE')
  AND NOT has_function_privilege('anon','public.fkt_vault_can_upload_finance_document(uuid,text,uuid)','EXECUTE'),
  'Only authenticated users can invoke Finance upload authorization preflight');

SELECT ok(to_regclass('public.finance_documents') IS NOT NULL,'Tabela de metadados documentais criada');
SELECT ok((SELECT public=false FROM storage.buckets WHERE id='fkt-finance-documents'),'Bucket documental é privado');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.finance_documents'::regclass),'RLS está ativo nos metadados');
SELECT ok(
  NOT has_table_privilege('authenticated','public.finance_documents','INSERT'),
  'O cliente não pode inserir metadados directamente'
);

SELECT ok(to_regclass('private.fkt_finance_document_uploads') IS NOT NULL
  AND (SELECT relrowsecurity FROM pg_class WHERE oid='private.fkt_finance_document_uploads'::regclass),
  'Contexto de quarentena financeiro existe e tem RLS');
SELECT ok(to_regprocedure('public.fkt_vault_register_finance_document_quarantine_upload(uuid,uuid,uuid,uuid,text,uuid,text,text,text,bigint,text)') IS NOT NULL
  AND has_function_privilege('service_role','public.fkt_vault_register_finance_document_quarantine_upload(uuid,uuid,uuid,uuid,text,uuid,text,text,text,bigint,text)','EXECUTE')
  AND NOT has_function_privilege('authenticated','public.fkt_vault_register_finance_document_quarantine_upload(uuid,uuid,uuid,uuid,text,uuid,text,text,text,bigint,text)','EXECUTE'),
  'Só service_role pode registar uploads financeiros em quarentena');
SELECT ok(to_regprocedure('public.fkt_vault_finish_finance_document_scan(uuid,uuid,text,text,text,text,text,text,text)') IS NOT NULL
  AND has_function_privilege('service_role','public.fkt_vault_finish_finance_document_scan(uuid,uuid,text,text,text,text,text,text,text)','EXECUTE')
  AND NOT has_function_privilege('authenticated','public.fkt_vault_finish_finance_document_scan(uuid,uuid,text,text,text,text,text,text,text)','EXECUTE'),
  'Só service_role pode finalizar análises de documentos financeiros');
SELECT ok(EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects'
  AND policyname='fkt_finance_documents_upload' AND with_check LIKE '%false%'),
  'Upload directo para o bucket financeiro está bloqueado');
SELECT ok(EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='finance_documents'
  AND policyname='finance_documents_insert' AND with_check='false'),
  'Inserção directa de metadados financeiros está bloqueada');

SELECT ok(NOT has_function_privilege('authenticated',
  'public.fkt_finance_register_document(uuid,text,uuid,text,text,text,bigint,text)','EXECUTE'),
  'RPC antiga de registo directo deixou de estar disponível ao cliente');


SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','f9100000-0000-4000-8000-000000000001',true);
SELECT ok(private.finance_has_capability('f9200000-0000-4000-8000-000000000001','view_documents'),'Owner pode consultar anexos');
SELECT ok(private.finance_has_capability('f9200000-0000-4000-8000-000000000001','manage_documents'),'Owner pode gerir anexos');

SELECT set_config('request.jwt.claim.sub','f9100000-0000-4000-8000-000000000002',true);
SELECT ok(NOT private.finance_has_capability('f9200000-0000-4000-8000-000000000001','view_documents'),'Membro sem concessão não pode consultar anexos');
SELECT ok(NOT private.finance_has_capability('f9200000-0000-4000-8000-000000000001','manage_documents'),'Membro sem concessão não pode anexar ficheiros');

SELECT set_config('request.jwt.claim.sub','f9100000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
  $$SELECT public.fkt_finance_grant_capability('f9200000-0000-4000-8000-000000000001','f9100000-0000-4000-8000-000000000002','view_documents',NULL)$$,
  'Owner pode delegar apenas consulta documental'
);
SELECT set_config('request.jwt.claim.sub','f9100000-0000-4000-8000-000000000002',true);
SELECT ok(
  private.finance_has_capability('f9200000-0000-4000-8000-000000000001','view_documents')
  AND NOT private.finance_has_capability('f9200000-0000-4000-8000-000000000001','manage_documents'),
  'Consulta documental delegada não concede permissão de upload'
);

SELECT * FROM finish();
ROLLBACK;

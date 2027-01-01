CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(11);
SELECT ok(to_regprocedure('public.fkt_vault_can_upload_lex_document(uuid,uuid)') IS NOT NULL,
  'Lex upload authorization preflight exists');
SELECT ok(has_function_privilege('authenticated','public.fkt_vault_can_upload_lex_document(uuid,uuid)','EXECUTE')
  AND NOT has_function_privilege('anon','public.fkt_vault_can_upload_lex_document(uuid,uuid)','EXECUTE'),
  'Only authenticated users can invoke Lex upload authorization preflight');
SELECT ok(to_regclass('private.fkt_lex_document_uploads') IS NOT NULL,'Private Lex quarantine context exists');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='private.fkt_lex_document_uploads'::regclass),'Lex quarantine context has RLS enabled');
SELECT ok(NOT has_table_privilege('authenticated','private.fkt_lex_document_uploads','SELECT')
  AND NOT has_table_privilege('service_role','private.fkt_lex_document_uploads','SELECT'),'Browser and service roles cannot read Lex upload context');
SELECT ok(to_regprocedure('public.fkt_vault_register_lex_document_quarantine_upload(uuid,uuid,uuid,uuid,uuid,text,text,text,text,date,text,text,bigint,text)') IS NOT NULL,'Lex quarantine registration RPC exists');
SELECT ok(has_function_privilege('service_role','public.fkt_vault_register_lex_document_quarantine_upload(uuid,uuid,uuid,uuid,uuid,text,text,text,text,date,text,text,bigint,text)','EXECUTE')
  AND NOT has_function_privilege('authenticated','public.fkt_vault_register_lex_document_quarantine_upload(uuid,uuid,uuid,uuid,uuid,text,text,text,text,date,text,text,bigint,text)','EXECUTE'),'Only service role can register Lex quarantine uploads');
SELECT ok(to_regprocedure('public.fkt_vault_finish_lex_document_scan(uuid,uuid,text,text,text,text,text,text,text)') IS NOT NULL,'Lex scan finalization RPC exists');
SELECT ok(has_function_privilege('service_role','public.fkt_vault_finish_lex_document_scan(uuid,uuid,text,text,text,text,text,text,text)','EXECUTE')
  AND NOT has_function_privilege('authenticated','public.fkt_vault_finish_lex_document_scan(uuid,uuid,text,text,text,text,text,text,text)','EXECUTE'),'Only service role can finalize Lex scans');
SELECT ok(position('fkt-vault-quarantine' IN pg_get_functiondef('public.fkt_vault_register_lex_document_quarantine_upload(uuid,uuid,uuid,uuid,uuid,text,text,text,text,date,text,text,bigint,text)'::regprocedure))>0
  AND position('documentos' IN pg_get_functiondef('public.fkt_vault_finish_lex_document_scan(uuid,uuid,text,text,text,text,text,text,text)'::regprocedure))>0
  AND EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='juridico_documentos' AND policyname='juridico_documentos_insert' AND with_check='false'),
  'Registration verifies quarantine, clean scans promote to documentos and direct inserts are blocked');
SELECT ok(
  EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public'
    AND table_name='juridico_documentos' AND column_name='created_by' AND is_nullable='YES')
  AND EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.juridico_documentos'::regclass
    AND tgname='juridico_documentos_set_author' AND NOT tgisinternal)
  AND position('fkt_lex_document_uploads' IN pg_get_functiondef(
    'private.fkt_lex_set_document_author()'::regprocedure
  )) > 0,
  'Lex documents preserve the uploader from the private upload context'
);
SELECT * FROM finish();
ROLLBACK;

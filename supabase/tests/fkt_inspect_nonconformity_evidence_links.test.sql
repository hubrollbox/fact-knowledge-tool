-- FKT Inspect: typed evidence links on NC and inherited Storage authorization.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions,public;

BEGIN;
SELECT plan(21);

SELECT has_table('public','inspect_nonconformity_evidence','Tabela de ligações NC/evidência existe');

SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.inspect_nonconformity_evidence'::regclass),
 'RLS activa');

SELECT ok(NOT has_table_privilege('anon','public.inspect_nonconformity_evidence','SELECT')
 AND NOT has_table_privilege('anon','public.inspect_nonconformity_evidence','INSERT'),
 'anon não tem acesso');

SELECT ok(has_table_privilege('authenticated','public.inspect_nonconformity_evidence','SELECT')
 AND NOT has_any_column_privilege('authenticated','public.inspect_nonconformity_evidence','INSERT')
 AND NOT has_table_privilege('authenticated','public.inspect_nonconformity_evidence','UPDATE')
 AND NOT has_table_privilege('authenticated','public.inspect_nonconformity_evidence','DELETE'),
 'authenticated só lê; escrita exclusivamente via RPC');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_evidence'::regclass AND conname='inspect_nonconformity_evidence_nc_scope_fk' AND contype='f'),
 'FK composta para NC');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_evidence'::regclass AND conname='inspect_nonconformity_evidence_audit_fk' AND contype='f'),
 'FK composta para evidência de auditoria');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_evidence'::regclass AND conname='inspect_nonconformity_evidence_operational_fk' AND contype='f'),
 'FK composta para evidência operacional');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_evidence'::regclass AND conname='inspect_nonconformity_evidence_exactly_one_source_check' AND contype='c'),
 'cada ligação referencia exactamente uma origem');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_audit_evidence'::regclass AND conname='inspect_audit_evidence_id_scope_unique' AND contype='u'),
 'evidência de auditoria tem chave candidata composta');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_record_evidence'::regclass AND conname='inspect_record_evidence_id_scope_unique' AND contype='u'),
 'evidência operacional tem chave candidata composta');

SELECT ok(EXISTS(SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='inspect_nonconformity_evidence_audit_unique')
 AND EXISTS(SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='inspect_nonconformity_evidence_operational_unique'),
 'não duplica a mesma evidência na mesma NC');

SELECT ok(EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='inspect_nonconformity_evidence' AND policyname='inspect_nonconformity_evidence_select' AND cmd='SELECT'),
 'leitura limitada à gestão e responsável atribuído');

SELECT ok(EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='inspect_nonconformity_evidence' AND policyname='inspect_nonconformity_evidence_insert' AND cmd='INSERT'),
 'criação limitada a manager/responsável HACCP');

SELECT ok(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_nonconformity_evidence'::regclass AND tgname='inspect_nonconformity_evidence_event' AND NOT tgisinternal),
 'ligação de evidência gera evento central');

SELECT ok(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_nonconformity_evidence'::regclass AND tgname='inspect_nonconformity_evidence_immutable' AND NOT tgisinternal),
 'ligação de evidência é imutável');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_events'::regclass AND conname='inspect_nonconformity_events_event_type_check' AND pg_get_constraintdef(oid) LIKE '%evidence_linked%'),
 'histórico central aceita evento evidence_linked');

SELECT ok((SELECT prosecdef FROM pg_proc WHERE oid='private.inspect_record_nonconformity_evidence_link()'::regprocedure)
 AND (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid='private.inspect_record_nonconformity_evidence_link()'::regprocedure),
 'trigger privilegiado usa search_path vazio');

SELECT ok(NOT has_function_privilege('anon','private.inspect_record_nonconformity_evidence_link()','EXECUTE')
 AND NOT has_function_privilege('authenticated','private.inspect_record_nonconformity_evidence_link()','EXECUTE'),
 'função de trigger não é invocável pelo cliente');

SELECT ok(NOT EXISTS(
 SELECT 1 FROM pg_policies
 WHERE schemaname='storage' AND tablename='objects'
   AND policyname='inspect_nonconformity_evidence_storage_read'
 ),
 'a ligação NC não cria uma política Storage paralela nem alarga acesso aos bytes');

SELECT ok(EXISTS(
 SELECT 1 FROM pg_policies
 WHERE schemaname='storage' AND tablename='objects'
   AND policyname='inspect_evidencias_read_linked'
 ),
 'Storage continua dependente da autorização da evidência de origem');

SELECT ok(
 has_function_privilege('authenticated','public.inspect_link_nonconformity_evidence(uuid,text,uuid,text)','EXECUTE')
 AND NOT has_function_privilege('anon','public.inspect_link_nonconformity_evidence(uuid,text,uuid,text)','EXECUTE'),
 'associação de evidência exclusivamente por RPC autenticada'
);

SELECT * FROM finish();
ROLLBACK;

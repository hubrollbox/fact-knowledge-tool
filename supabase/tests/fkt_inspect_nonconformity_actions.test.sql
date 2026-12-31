-- FKT Inspect: corrective action lifecycle and independent verification contract.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions,public;

BEGIN;
SELECT plan(36);

SELECT has_table('public','inspect_nonconformity_actions','Tabela de acções correctivas existe');
SELECT has_table('public','inspect_nonconformity_verifications','Tabela de verificações de eficácia existe');

SELECT ok(
 (SELECT relrowsecurity FROM pg_class WHERE oid='public.inspect_nonconformity_actions'::regclass)
 AND (SELECT relrowsecurity FROM pg_class WHERE oid='public.inspect_nonconformity_verifications'::regclass),
 'RLS activa nas duas tabelas'
);

SELECT ok(NOT has_table_privilege('anon','public.inspect_nonconformity_actions','SELECT')
 AND NOT has_table_privilege('anon','public.inspect_nonconformity_actions','INSERT')
 AND NOT has_table_privilege('anon','public.inspect_nonconformity_verifications','SELECT'),
 'anon não tem acesso');

SELECT ok(has_table_privilege('authenticated','public.inspect_nonconformity_actions','SELECT')
 AND NOT has_any_column_privilege('authenticated','public.inspect_nonconformity_actions','INSERT')
 AND NOT has_any_column_privilege('authenticated','public.inspect_nonconformity_actions','UPDATE'),
 'authenticated só lê; escrita de acções exclusivamente via RPC');

SELECT ok(NOT has_table_privilege('authenticated','public.inspect_nonconformity_actions','DELETE'),
 'não existe DELETE directo de acções');

SELECT ok(has_table_privilege('authenticated','public.inspect_nonconformity_verifications','SELECT')
 AND NOT has_table_privilege('authenticated','public.inspect_nonconformity_verifications','INSERT')
 AND NOT has_table_privilege('authenticated','public.inspect_nonconformity_verifications','UPDATE')
 AND NOT has_table_privilege('authenticated','public.inspect_nonconformity_verifications','DELETE'),
 'verificações são leitura apenas; escrita exclusivamente via RPC');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_actions'::regclass AND conname='inspect_nonconformity_actions_nc_scope_fk' AND contype='f'),
 'FK composta da acção para NC');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_actions'::regclass AND conname='inspect_nonconformity_actions_id_scope_unique' AND contype='u'),
 'chave candidata composta da acção');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_actions'::regclass AND conname='inspect_nonconformity_actions_completion_check' AND contype='c'),
 'conclusão exige nota, actor e instante');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_actions'::regclass AND conname='inspect_nonconformity_actions_action_type_check' AND contype='c'),
 'tipo de acção limitado ao catálogo');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_actions'::regclass AND conname='inspect_nonconformity_actions_status_check' AND contype='c'),
 'estado de acção limitado ao catálogo');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_verifications'::regclass AND conname='inspect_nonconformity_verifications_nc_scope_fk' AND contype='f'),
 'FK composta da verificação para NC');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_verifications'::regclass AND conname='inspect_nonconformity_verifications_action_fk' AND contype='f'),
 'FK composta da verificação para a acção exacta');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_verifications'::regclass AND conname='inspect_nonconformity_verifications_outcome_check' AND contype='c'),
 'resultado de eficácia limitado ao catálogo');

SELECT ok(EXISTS(SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='inspect_nonconformity_actions_scope_status_idx'),
 'índice por NC/estado/prazo');

SELECT ok(EXISTS(SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='inspect_nonconformity_actions_responsible_idx'),
 'índice por responsável e estado');

SELECT ok(EXISTS(SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='inspect_nonconformity_verifications_action_idx'),
 'índice cronológico de verificações');

SELECT ok(EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='inspect_nonconformity_actions' AND policyname='inspect_nonconformity_actions_select' AND cmd='SELECT'),
 'leitura de acções limitada a membros activos');

SELECT ok(EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='inspect_nonconformity_actions' AND policyname='inspect_nonconformity_actions_insert' AND cmd='INSERT'),
 'atribuição de acções limitada a manager/responsável HACCP');

SELECT ok(EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='inspect_nonconformity_actions' AND policyname='inspect_nonconformity_actions_update' AND cmd='UPDATE'),
 'actualização limitada ao responsável activo ou gestão');

SELECT ok(EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='inspect_nonconformity_verifications' AND policyname='inspect_nonconformity_verifications_select' AND cmd='SELECT'),
 'leitura de verificações limitada à gestão e ao responsável');

SELECT ok(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_nonconformity_actions'::regclass AND tgname='inspect_nonconformity_actions_00_guard' AND NOT tgisinternal),
 'trigger valida atribuição, membership e transições');

SELECT ok(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_nonconformity_actions'::regclass AND tgname='inspect_nonconformity_actions_event' AND NOT tgisinternal),
 'acções geram histórico central');

SELECT ok(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_nonconformity_actions'::regclass AND tgname='inspect_nonconformity_actions_sync_nc' AND NOT tgisinternal),
 'atribuição/conclusão actualiza estado da NC');

SELECT ok(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_nonconformity_verifications'::regclass AND tgname='inspect_nonconformity_verifications_event' AND NOT tgisinternal),
 'verificações geram evento central');

SELECT ok(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_nonconformity_verifications'::regclass AND tgname='inspect_nonconformity_verifications_immutable' AND NOT tgisinternal),
 'verificações são append-only');

SELECT ok(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_nonconformities'::regclass AND tgname='inspect_nonconformities_status_event' AND NOT tgisinternal),
 'transições da NC geram histórico');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_events'::regclass AND conname='inspect_nonconformity_events_event_type_check' AND pg_get_constraintdef(oid) LIKE '%effectiveness_failed%' AND pg_get_constraintdef(oid) LIKE '%action_completed%'),
 'histórico central aceita eventos de acção e eficácia');

SELECT ok((SELECT prosecdef FROM pg_proc WHERE oid='private.inspect_verify_nonconformity_action(uuid,text,text)'::regprocedure)
 AND (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid='private.inspect_verify_nonconformity_action(uuid,text,text)'::regprocedure),
 'RPC interna de eficácia é SECURITY DEFINER com search_path vazio');

SELECT ok(has_function_privilege('authenticated','public.inspect_verify_nonconformity_action(uuid,text,text)','EXECUTE')
 AND NOT has_function_privilege('anon','public.inspect_verify_nonconformity_action(uuid,text,text)','EXECUTE'),
 'RPC pública de eficácia apenas para authenticated');

SELECT ok(NOT has_function_privilege('authenticated','private.inspect_guard_nonconformity_action()','EXECUTE')
 AND NOT has_function_privilege('authenticated','private.inspect_record_nonconformity_action_event()','EXECUTE')
 AND NOT has_function_privilege('authenticated','private.inspect_record_nonconformity_verification_event()','EXECUTE'),
 'funções internas de trigger não são invocáveis pelo cliente');

SELECT ok((SELECT prosecdef FROM pg_proc WHERE oid='private.inspect_guard_nonconformity_action()'::regprocedure)
 AND (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid='private.inspect_guard_nonconformity_action()'::regprocedure),
 'guarda de acção usa privilégios e search_path controlados');

SELECT ok((SELECT prosecdef FROM pg_proc WHERE oid='private.inspect_record_nonconformity_action_event()'::regprocedure)
 AND (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid='private.inspect_record_nonconformity_action_event()'::regprocedure),
 'trigger de histórico de acções usa search_path vazio');

SELECT ok((SELECT prosecdef FROM pg_proc WHERE oid='private.inspect_record_nonconformity_verification_event()'::regprocedure)
 AND (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid='private.inspect_record_nonconformity_verification_event()'::regprocedure),
 'trigger de histórico de eficácia usa search_path vazio');

SELECT ok(
 has_function_privilege('authenticated','public.inspect_create_nonconformity_action(uuid,text,text,text,uuid,timestamp with time zone)','EXECUTE')
 AND has_function_privilege('authenticated','public.inspect_complete_nonconformity_action(uuid,text)','EXECUTE')
 AND NOT has_function_privilege('anon','public.inspect_create_nonconformity_action(uuid,text,text,text,uuid,timestamp with time zone)','EXECUTE'),
 'atribuição e conclusão apenas por RPC autenticada'
);

SELECT * FROM finish();
ROLLBACK;

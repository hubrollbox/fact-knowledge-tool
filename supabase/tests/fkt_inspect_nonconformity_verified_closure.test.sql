-- FKT Inspect: verified NC closure guard.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions,public;

BEGIN;
SELECT plan(19);

SELECT has_function('public','inspect_close_nonconformity',ARRAY['uuid','text'],'RPC pública de encerramento existe');
SELECT has_function('private','inspect_close_nonconformity',ARRAY['uuid','text'],'RPC interna de encerramento existe');

SELECT ok((SELECT prosecdef FROM pg_proc WHERE oid='private.inspect_close_nonconformity(uuid,text)'::regprocedure)
 AND (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid='private.inspect_close_nonconformity(uuid,text)'::regprocedure),
 'RPC interna é SECURITY DEFINER com search_path vazio');

SELECT ok(has_function_privilege('authenticated','public.inspect_close_nonconformity(uuid,text)','EXECUTE')
 AND NOT has_function_privilege('anon','public.inspect_close_nonconformity(uuid,text)','EXECUTE'),
 'RPC pública só é executável por authenticated');

SELECT ok(NOT has_table_privilege('authenticated','public.inspect_nonconformities','UPDATE')
 AND NOT has_table_privilege('authenticated','public.inspect_nonconformities','DELETE'),
 'cliente não pode alterar estado/fecho directamente');

SELECT ok(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_nonconformities'::regclass
 AND tgname='inspect_nonconformities_status_event' AND NOT tgisinternal),
 'transição de encerramento gera evento');

SELECT ok((SELECT prosecdef FROM pg_proc WHERE oid='private.inspect_guard_nonconformity_status_event()'::regprocedure)
 AND (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid='private.inspect_guard_nonconformity_status_event()'::regprocedure),
 'trigger de estado usa privilégios e search_path controlados');

SELECT ok(NOT has_function_privilege('authenticated','private.inspect_close_nonconformity(uuid,text)','EXECUTE'),
 'função interna não é invocável directamente');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformities'::regclass
 AND conname='inspect_nonconformities_closure_check' AND contype='c'),
 'constraint exige motivo e instante para fecho');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_sources'::regclass
 AND conname='inspect_nonconformity_sources_nc_scope_fk' AND contype='f'),
 'a NC mantém origem tipada e ligada ao mesmo estabelecimento');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_evidence'::regclass
 AND conname='inspect_nonconformity_evidence_nc_scope_fk' AND contype='f'),
 'a NC mantém evidência ligada ao mesmo estabelecimento');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_actions'::regclass
 AND conname='inspect_nonconformity_actions_nc_scope_fk' AND contype='f'),
 'as acções pertencem à NC e ao estabelecimento');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_verifications'::regclass
 AND conname='inspect_nonconformity_verifications_action_fk' AND contype='f'),
 'a eficácia pertence à acção exacta');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_verifications'::regclass
 AND conname='inspect_nonconformity_verifications_outcome_check' AND contype='c'),
 'resultado de eficácia é controlado');

SELECT ok(EXISTS(SELECT 1 FROM pg_indexes WHERE schemaname='public'
 AND indexname='inspect_nonconformity_verifications_action_idx'),
 'histórico de eficácia pode determinar a verificação mais recente');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_actions'::regclass
 AND conname='inspect_nonconformity_actions_completion_check' AND contype='c'),
 'acção só é completed com nota, autor e instante');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_nonconformity_events'::regclass
 AND conname='inspect_nonconformity_events_event_type_check'
 AND pg_get_constraintdef(oid) LIKE '%status_changed%'),
 'histórico central aceita evento de fecho/estado');

SELECT ok((SELECT pg_get_functiondef('private.inspect_close_nonconformity(uuid,text)'::regprocedure)
 LIKE '%inspect_nonconformity_sources%'
 AND pg_get_functiondef('private.inspect_close_nonconformity(uuid,text)'::regprocedure)
 LIKE '%inspect_nonconformity_evidence%'
 AND pg_get_functiondef('private.inspect_close_nonconformity(uuid,text)'::regprocedure)
 LIKE '%inspect_nonconformity_verifications%'),
 'fecho exige origem, evidência e eficácia registadas');

SELECT ok((SELECT pg_get_functiondef('private.inspect_close_nonconformity(uuid,text)'::regprocedure)
 LIKE '%ORDER BY v2.verified_at DESC%'
 AND pg_get_functiondef('private.inspect_close_nonconformity(uuid,text)'::regprocedure)
 LIKE '%outcome=''effective''%'),
 'fecho valida a verificação mais recente como efectiva');

SELECT * FROM finish();
ROLLBACK;

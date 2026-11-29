-- FKT Inspect — receipt finalisation and immutable history.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions,public;
BEGIN;
SELECT plan(15);
SELECT ok(to_regclass('public.inspect_receipt_events') IS NOT NULL,'Tabela de eventos de recepção existe');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.inspect_receipt_events'::regclass),'RLS activa nos eventos');
SELECT ok(NOT has_table_privilege('authenticated','public.inspect_receipt_events','INSERT'),'Cliente não escreve eventos directamente');
SELECT ok(NOT has_table_privilege('authenticated','public.inspect_receipt_events','UPDATE'),'Cliente não altera eventos');
SELECT ok(NOT has_table_privilege('authenticated','public.inspect_receipt_events','DELETE'),'Cliente não apaga eventos');
SELECT ok(NOT has_table_privilege('authenticated','public.inspect_receipts','UPDATE')
 AND NOT has_column_privilege('authenticated','public.inspect_receipts','notes','UPDATE'),'Cliente não altera cabeçalho directamente');
SELECT ok(NOT has_table_privilege('authenticated','public.inspect_receipt_items','UPDATE')
 AND NOT has_column_privilege('authenticated','public.inspect_receipt_items','condition_status','UPDATE')
 AND NOT has_column_privilege('authenticated','public.inspect_receipt_items','notes','UPDATE'),'Cliente não altera linhas directamente');
SELECT ok(to_regprocedure('public.inspect_finalize_receipt(uuid)') IS NOT NULL,'RPC transaccional de finalização existe');
SELECT ok(has_function_privilege('authenticated','public.inspect_finalize_receipt(uuid)','EXECUTE'),'Utilizador autenticado pode invocar finalização');
SELECT ok(NOT has_function_privilege('anon','public.inspect_finalize_receipt(uuid)','EXECUTE'),'Utilizador anónimo não pode finalizar');
SELECT ok(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_receipts'::regclass AND tgname='inspect_receipts_state_guard' AND NOT tgisinternal),'Transição de estado protegida');
SELECT ok(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_receipts'::regclass AND tgname='inspect_receipts_event_log' AND NOT tgisinternal),'Eventos gerados no servidor');
SELECT ok(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_receipt_events'::regclass AND tgname='inspect_receipt_events_immutable' AND NOT tgisinternal),'Histórico imutável');
SELECT ok((SELECT pg_get_functiondef('private.inspect_log_receipt_event()'::regprocedure) LIKE '%product_name%'
 AND pg_get_functiondef('private.inspect_log_receipt_event()'::regprocedure) LIKE '%temperature_value%'),
 'Evento final conserva snapshot dos artigos e medições');
SELECT ok((SELECT pg_get_constraintdef(oid) LIKE '%finalized_at%' FROM pg_constraint
 WHERE conrelid='public.inspect_receipts'::regclass AND conname='inspect_receipts_finalization_pair_check'),
 'Estado final exige autor e instante de finalização');
SELECT * FROM finish();
ROLLBACK;

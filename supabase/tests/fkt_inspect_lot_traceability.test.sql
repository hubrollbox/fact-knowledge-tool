-- FKT Inspect — lot lineage and transformation schema/access checks.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions,public;
BEGIN;
SELECT plan(19);
SELECT has_table('public','inspect_lots','Lotes alimentares');
SELECT has_table('public','inspect_lot_receipt_items','Ligação N:M recepção/lotes');
SELECT has_table('public','inspect_lot_transformations','Transformações');
SELECT has_table('public','inspect_lot_transformation_inputs','Entradas das transformações');
SELECT has_table('public','inspect_lot_events','Eventos de rastreabilidade');
SELECT ok((SELECT bool_and(relrowsecurity) FROM pg_class WHERE oid IN (
 'public.inspect_lots'::regclass,'public.inspect_lot_receipt_items'::regclass,
 'public.inspect_lot_transformations'::regclass,'public.inspect_lot_transformation_inputs'::regclass,
 'public.inspect_lot_events'::regclass)),'RLS activa em todas as tabelas');
SELECT ok(NOT has_table_privilege('authenticated','public.inspect_lot_events','INSERT')
 AND NOT has_table_privilege('authenticated','public.inspect_lot_events','UPDATE')
 AND NOT has_table_privilege('authenticated','public.inspect_lot_events','DELETE'),'Eventos não podem ser escritos/editados/apagados pelo cliente');
SELECT ok(NOT has_table_privilege('authenticated','public.inspect_lots','DELETE')
 AND NOT has_table_privilege('authenticated','public.inspect_lot_receipt_items','DELETE')
 AND NOT has_table_privilege('authenticated','public.inspect_lot_transformations','DELETE')
 AND NOT has_table_privilege('authenticated','public.inspect_lot_transformation_inputs','DELETE'),'Sem DELETE directo');
SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_lots'::regclass AND conname='inspect_lots_establishment_id_internal_lot_code_key'),'Código interno único por estabelecimento');
SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_lot_receipt_items'::regclass AND contype='u'),'Relação lote/linha tem unicidade');
SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_lot_transformations'::regclass AND contype='u'),'Um lote de saída só tem uma transformação de origem');
SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_lot_transformation_inputs'::regclass AND contype='u'),'Uma entrada não duplica na mesma transformação');
SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_lots'::regclass AND pg_get_constraintdef(oid) LIKE '%quantity%unit_code%'),'Quantidade e unidade são um par');
SELECT ok(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_lot_events'::regclass AND tgname='inspect_lot_events_immutable'),'Histórico de lotes imutável');
SELECT ok((SELECT count(*)=5 FROM pg_trigger WHERE NOT tgisinternal AND tgname IN (
 'inspect_lots_created_event','inspect_lots_status_event','inspect_lot_receipt_link_event','inspect_lot_transformation_event','inspect_lot_transformation_input_event')),'Eventos de lotes e entradas de transformação criados automaticamente');
SELECT ok(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_lot_receipt_items'::regclass AND tgname='inspect_lot_receipt_link_validate'),'Ligação ao lote valida produto, fornecedor e aceitação');
SELECT ok(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_lot_transformation_inputs'::regclass AND tgname='inspect_lot_transformation_input_validate'),'Transformação valida lote interno de saída');
SELECT ok(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_lot_transformation_inputs'::regclass AND tgname='inspect_lot_transformation_input_event'),'Cada lote de entrada gera evento no lote de saída');
SELECT ok(NOT has_table_privilege('anon','public.inspect_lots','SELECT'),'anon não consulta lotes');
SELECT * FROM finish();
ROLLBACK;

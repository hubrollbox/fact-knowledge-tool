-- FKT Inspect — transactional lot operation permissions and RPC contract.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions,public;
BEGIN;
SELECT plan(18);
SELECT has_function('public','inspect_register_supplier_lot',ARRAY['uuid','text','text','date','numeric','text','text'],'RPC de registo de lote recebido');
SELECT has_function('public','inspect_record_lot_transformation',ARRAY['text','uuid','timestamp with time zone','text','jsonb','date','numeric','text','text','text'],'RPC de transformação');
SELECT ok(has_function_privilege('authenticated','public.inspect_register_supplier_lot(uuid,text,text,date,numeric,text,text)','EXECUTE'),'Utilizador autenticado pode registar lote via RPC');
SELECT ok(has_function_privilege('authenticated','public.inspect_record_lot_transformation(text,uuid,timestamptz,text,jsonb,date,numeric,text,text,text)','EXECUTE'),'Utilizador autenticado pode registar transformação via RPC');
SELECT ok(NOT has_function_privilege('anon','public.inspect_register_supplier_lot(uuid,text,text,date,numeric,text,text)','EXECUTE'),'anon não regista lotes');
SELECT ok(NOT has_function_privilege('anon','public.inspect_record_lot_transformation(text,uuid,timestamptz,text,jsonb,date,numeric,text,text,text)','EXECUTE'),'anon não regista transformações');
SELECT ok(NOT has_table_privilege('authenticated','public.inspect_lots','INSERT')
 AND NOT has_table_privilege('authenticated','public.inspect_lot_receipt_items','INSERT')
 AND NOT has_table_privilege('authenticated','public.inspect_lot_transformations','INSERT')
 AND NOT has_table_privilege('authenticated','public.inspect_lot_transformation_inputs','INSERT'),'Escrita directa substituída por RPCs');
SELECT ok(NOT has_column_privilege('authenticated','public.inspect_lots','internal_lot_code','INSERT'),'Sem grant de inserção por coluna em lotes');
SELECT ok(NOT has_column_privilege('authenticated','public.inspect_lot_receipt_items','lot_id','INSERT'),'Sem grant de inserção por coluna em ligações à recepção');
SELECT ok(NOT has_column_privilege('authenticated','public.inspect_lot_transformations','output_lot_id','INSERT'),'Sem grant de inserção por coluna em transformações');
SELECT ok(NOT has_column_privilege('authenticated','public.inspect_lot_transformation_inputs','input_lot_id','INSERT'),'Sem grant de inserção por coluna em entradas de transformação');
SELECT ok((SELECT pg_get_functiondef('public.inspect_register_supplier_lot(uuid,text,text,date,numeric,text,text)'::regprocedure) LIKE '%v_allocated+_quantity>v_item.quantity%'),'RPC impede alocar mais do que a quantidade recebida');
SELECT ok((SELECT pg_get_functiondef('public.inspect_register_supplier_lot(uuid,text,text,date,numeric,text,text)'::regprocedure) LIKE '%condition_status%accepted%'),'RPC exige linha aceite');
SELECT ok((SELECT pg_get_functiondef('public.inspect_record_lot_transformation(text,uuid,timestamptz,text,jsonb,date,numeric,text,text,text)'::regprocedure) LIKE '%jsonb_array_length(_inputs)=0%'),'RPC exige pelo menos um lote de entrada');
SELECT ok((SELECT pg_get_functiondef('public.inspect_record_lot_transformation(text,uuid,timestamptz,text,jsonb,date,numeric,text,text,text)'::regprocedure) LIKE '%count(DISTINCT x.lot_id)%'),'RPC impede duplicar lotes de entrada');
SELECT ok(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_receipt_items'::regclass AND tgname='inspect_receipt_items_draft_guard'),'Inserção de linhas sincronizada com finalização da recepção');
SELECT ok(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_lot_transformations'::regclass AND tgname='inspect_lot_transformation_output_validate'),'Lote de saída validado ao criar transformação');
SELECT ok(NOT has_table_privilege('authenticated','public.inspect_lot_events','INSERT'),'Histórico não pode ser adulterado pelo cliente');
SELECT * FROM finish();
ROLLBACK;

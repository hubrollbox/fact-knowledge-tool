-- FKT Inspect — operational lot event RPC and access contract.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions,public;
BEGIN;
SELECT plan(17);
SELECT has_function('public','inspect_record_lot_operation',ARRAY['uuid','text','text','numeric','text','text'],'RPC de eventos operacionais de lotes');
SELECT ok(has_function_privilege('authenticated','public.inspect_record_lot_operation(uuid,text,text,numeric,text,text)','EXECUTE'),'authenticated pode registar operações pela RPC');
SELECT ok(NOT has_function_privilege('anon','public.inspect_record_lot_operation(uuid,text,text,numeric,text,text)','EXECUTE'),'anon não pode registar operações');
SELECT ok(NOT has_table_privilege('authenticated','public.inspect_lot_events','INSERT'),'não existe escrita directa em eventos');
SELECT ok(NOT has_table_privilege('authenticated','public.inspect_lot_events','UPDATE'),'não existe edição directa de eventos');
SELECT ok(NOT has_table_privilege('authenticated','public.inspect_lot_events','DELETE'),'não existe eliminação directa de eventos');
SELECT ok(EXISTS(
 SELECT 1 FROM pg_constraint
 WHERE conrelid='public.inspect_lot_events'::regclass
  AND conname='inspect_lot_events_event_type_check'
  AND pg_get_constraintdef(oid) LIKE '%used%'
  AND pg_get_constraintdef(oid) LIKE '%returned%'
  AND pg_get_constraintdef(oid) LIKE '%discarded%'
  AND pg_get_constraintdef(oid) LIKE '%package_opened%'
),'check constraint preserva abertura e inclui utilização, devolução e eliminação');
SELECT ok((SELECT pg_get_functiondef('public.inspect_record_lot_operation(uuid,text,text,numeric,text,text)'::regprocedure) LIKE '%private.inspect_has_active_establishment_role%'),'RPC valida membership e função no servidor');
SELECT ok((SELECT pg_get_functiondef('public.inspect_record_lot_operation(uuid,text,text,numeric,text,text)'::regprocedure) LIKE '%ARRAY[''manager'',''haccp_responsible'',''staff'']%'),'utilização permite staff, gestor e responsável HACCP');
SELECT ok((SELECT pg_get_functiondef('public.inspect_record_lot_operation(uuid,text,text,numeric,text,text)'::regprocedure) LIKE '%ARRAY[''manager'',''haccp_responsible'']%'),'devolução e eliminação exigem gestor ou responsável HACCP');
SELECT ok((SELECT pg_get_functiondef('public.inspect_record_lot_operation(uuid,text,text,numeric,text,text)'::regprocedure) LIKE '%v_lot.status%active%'),'RPC só aceita lotes activos');
SELECT ok((SELECT pg_get_functiondef('public.inspect_record_lot_operation(uuid,text,text,numeric,text,text)'::regprocedure) LIKE '%origin_type%supplier%'),'devolução só aceita lotes de fornecedor');
SELECT ok((SELECT pg_get_functiondef('public.inspect_record_lot_operation(uuid,text,text,numeric,text,text)'::regprocedure) LIKE '%_quantity IS NULL%_unit_code IS NULL%'),'quantidade e unidade são validadas em conjunto');
SELECT ok((SELECT pg_get_functiondef('public.inspect_record_lot_operation(uuid,text,text,numeric,text,text)'::regprocedure) LIKE '%jsonb_strip_nulls%'),'payload não guarda campos nulos');
SELECT ok((SELECT pg_get_functiondef('public.inspect_record_lot_operation(uuid,text,text,numeric,text,text)'::regprocedure) NOT LIKE '%UPDATE public.inspect_lots%'),'RPC não altera quantidades nem estado do lote');
SELECT ok(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_lot_events'::regclass AND tgname='inspect_lot_events_immutable'),'eventos continuam imutáveis');
SELECT ok((SELECT pg_get_functiondef('public.inspect_get_lot_traceability(uuid)'::regprocedure) LIKE '%event_data%'),'consulta de rastreabilidade inclui os eventos');
SELECT * FROM finish();
ROLLBACK;

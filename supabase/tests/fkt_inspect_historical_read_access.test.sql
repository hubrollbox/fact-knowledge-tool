-- FKT Inspect — historical read access for receiving and lot lineage.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions,public;
BEGIN;
SELECT plan(9);
SELECT ok((SELECT pg_get_expr(polqual,polrelid) LIKE '%inspect_can_read_establishment_history%'
 AND pg_get_expr(polqual,polrelid) LIKE '%inspect_has_active_establishment_role%'
 FROM pg_policy WHERE polrelid='public.inspect_receipts'::regclass AND polname='inspect_receipts_select'),
 'Recepções preservam leitura histórica à gestão');
SELECT ok((SELECT pg_get_expr(polqual,polrelid) LIKE '%inspect_can_read_establishment_history%'
 AND pg_get_expr(polqual,polrelid) LIKE '%inspect_has_active_establishment_role%'
 FROM pg_policy WHERE polrelid='public.inspect_receipt_events'::regclass AND polname='inspect_receipt_events_select'),
 'Eventos de recepção preservam leitura histórica');
SELECT ok((SELECT pg_get_expr(polqual,polrelid) LIKE '%inspect_can_read_establishment_history%'
 AND pg_get_expr(polqual,polrelid) LIKE '%inspect_has_active_establishment_role%'
 FROM pg_policy WHERE polrelid='public.inspect_lots'::regclass AND polname='inspect_lots_select'),
 'Lotes preservam leitura histórica');
SELECT ok((SELECT pg_get_expr(polqual,polrelid) LIKE '%inspect_can_read_establishment_history%'
 AND pg_get_expr(polqual,polrelid) LIKE '%inspect_has_active_establishment_role%'
 FROM pg_policy WHERE polrelid='public.inspect_lot_events'::regclass AND polname='inspect_lot_events_select'),
 'Eventos de lote preservam leitura histórica');
SELECT ok((SELECT pg_get_expr(polqual,polrelid) LIKE '%inspect_can_read_establishment_history%'
 FROM pg_policy WHERE polrelid='public.inspect_lot_openings'::regclass AND polname='inspect_lot_openings_select'),
 'Aberturas preservam leitura histórica');
SELECT ok((SELECT count(*)=9 FROM pg_policy WHERE polname IN (
 'inspect_receipts_select','inspect_receipt_items_select','inspect_receipt_events_select',
 'inspect_lots_select','inspect_lot_receipt_items_select','inspect_lot_transformations_select',
 'inspect_lot_transformation_inputs_select','inspect_lot_events_select','inspect_lot_openings_select')),
 'Todas as políticas de leitura de recepção e lotes foram substituídas');
SELECT ok(NOT has_table_privilege('authenticated','public.inspect_receipt_events','INSERT'),
 'Histórico de recepção continua sem escrita directa');
SELECT ok(NOT has_table_privilege('authenticated','public.inspect_lot_events','INSERT'),
 'Histórico de lotes continua sem escrita directa');
SELECT ok(has_function_privilege('authenticated','private.inspect_can_read_establishment_history(uuid,uuid)','EXECUTE'),
 'Função de autorização histórica disponível para authenticated');
SELECT * FROM finish();
ROLLBACK;

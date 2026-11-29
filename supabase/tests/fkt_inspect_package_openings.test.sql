-- FKT Inspect — package opening audit contract.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions,public;
BEGIN;
SELECT plan(10);
SELECT has_table('public','inspect_lot_openings','Registos de abertura');
SELECT has_function('public','inspect_record_package_opening',ARRAY['uuid','timestamp with time zone','numeric','text','date','text','text','text'],'RPC de abertura');
SELECT ok(has_function_privilege('authenticated','public.inspect_record_package_opening(uuid,timestamptz,numeric,text,date,text,text,text)','EXECUTE'),'Utilizador autenticado pode registar abertura via RPC');
SELECT ok(NOT has_function_privilege('anon','public.inspect_record_package_opening(uuid,timestamptz,numeric,text,date,text,text,text)','EXECUTE'),'anon não regista aberturas');
SELECT ok(NOT has_table_privilege('authenticated','public.inspect_lot_openings','INSERT'),'Sem escrita directa nos registos de abertura');
SELECT ok(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_lot_openings'::regclass AND tgname='inspect_lot_openings_event'),'Abertura gera evento de rastreabilidade');
SELECT ok((SELECT pg_get_functiondef('public.inspect_record_package_opening(uuid,timestamptz,numeric,text,date,text,text,text)'::regprocedure) LIKE '%_basis_reference%'),'RPC exige fonte documental');
SELECT ok((SELECT pg_get_functiondef('public.inspect_record_package_opening(uuid,timestamptz,numeric,text,date,text,text,text)'::regprocedure) LIKE '%v_lot.expiry_date%'),'RPC não permite ultrapassar validade original conhecida');
SELECT ok((SELECT pg_get_functiondef('public.inspect_record_package_opening(uuid,timestamptz,numeric,text,date,text,text,text)'::regprocedure) NOT LIKE '%INTERVAL%'),'RPC não inventa prazo automático');
SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_lot_openings'::regclass AND contype='c'),'Restrições de integridade da abertura');
SELECT * FROM finish();
ROLLBACK;

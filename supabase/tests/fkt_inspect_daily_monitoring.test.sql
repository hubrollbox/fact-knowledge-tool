-- FKT Inspect — daily monitoring foundation.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(29);

SELECT ok(to_regclass('public.inspect_monitoring_controls') IS NOT NULL,'Tabela de controlos existe');
SELECT ok(to_regclass('public.inspect_monitoring_assignments') IS NOT NULL,'Tabela de atribuições existe');
SELECT ok(to_regclass('public.inspect_monitoring_schedule_cursors') IS NOT NULL,'Cursor de geração existe');
SELECT ok(to_regclass('public.inspect_monitoring_tasks') IS NOT NULL,'Tabela de tarefas existe');
SELECT ok(to_regclass('public.inspect_monitoring_records') IS NOT NULL,'Tabela de registos existe');
SELECT ok(to_regclass('public.inspect_monitoring_record_events') IS NOT NULL,'Tabela de eventos existe');

SELECT ok(
 (SELECT bool_and(relrowsecurity) FROM pg_class WHERE oid IN (
  'public.inspect_monitoring_controls'::regclass,
  'public.inspect_monitoring_assignments'::regclass,
  'public.inspect_monitoring_schedule_cursors'::regclass,
  'public.inspect_monitoring_tasks'::regclass,
  'public.inspect_monitoring_records'::regclass,
  'public.inspect_monitoring_record_events'::regclass
 )),
 'RLS activa em todas as tabelas operacionais'
);

SELECT ok(NOT has_table_privilege('anon','public.inspect_monitoring_controls','SELECT'),'anon não consulta controlos');
SELECT ok(NOT has_table_privilege('anon','public.inspect_monitoring_records','SELECT'),'anon não consulta registos');
SELECT ok(NOT has_table_privilege('authenticated','public.inspect_monitoring_records','INSERT'),'Não existe INSERT directo de registos');
SELECT ok(NOT has_table_privilege('authenticated','public.inspect_monitoring_records','UPDATE'),'Não existe UPDATE directo de registos');
SELECT ok(NOT has_table_privilege('authenticated','public.inspect_monitoring_records','DELETE'),'Não existe DELETE directo de registos');
SELECT ok(NOT has_table_privilege('authenticated','public.inspect_monitoring_record_events','INSERT'),'Não existe INSERT directo de eventos');
SELECT ok(NOT has_table_privilege('authenticated','public.inspect_monitoring_record_events','UPDATE'),'Não existe UPDATE directo de eventos');
SELECT ok(NOT has_table_privilege('authenticated','public.inspect_monitoring_record_events','DELETE'),'Não existe DELETE directo de eventos');
SELECT ok(NOT has_table_privilege('authenticated','public.inspect_monitoring_tasks','INSERT'),'As tarefas só são geradas por RPC');

SELECT ok(EXISTS(SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='inspect_monitoring_tasks_control_schedule_unique'),'Geração tem unicidade por controlo e instante');
SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_equipment'::regclass AND conname='inspect_equipment_id_establishment_unique'), 'Equipamento tem chave composta por organização e estabelecimento');
SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_monitoring_controls'::regclass AND conname='inspect_monitoring_controls_parameter_fk'),'Controlo referencia parâmetro da mesma medida/versão');
SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_monitoring_records'::regclass AND conname='inspect_monitoring_records_parameter_fk'), 'A leitura referencia o parâmetro da medida e versão exactas');
SELECT ok(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_monitoring_records'::regclass AND tgname='inspect_monitoring_records_immutable' AND NOT tgisinternal),'Registos submetidos têm trigger de imutabilidade');
SELECT ok(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_monitoring_controls'::regclass AND tgname='inspect_monitoring_controls_plan_guard' AND NOT tgisinternal),'Controlos exigem versão HACCP publicada');

SELECT ok(to_regprocedure('public.inspect_generate_monitoring_tasks(uuid,timestamp with time zone,timestamp with time zone)') IS NOT NULL,'RPC de geração existe');
SELECT ok(to_regprocedure('public.inspect_submit_monitoring_record(uuid,numeric,text,text,text,timestamp with time zone,boolean,text)') IS NOT NULL,'RPC de submissão existe');
SELECT ok(to_regprocedure('public.inspect_correct_monitoring_record(uuid,numeric,text,text,text)') IS NOT NULL,'RPC de correcção auditada existe');

SELECT ok(NOT has_function_privilege('anon','public.inspect_generate_monitoring_tasks(uuid,timestamp with time zone,timestamp with time zone)','EXECUTE'),'anon não gera tarefas');
SELECT ok(has_function_privilege('authenticated','public.inspect_generate_monitoring_tasks(uuid,timestamp with time zone,timestamp with time zone)','EXECUTE'),'authenticated pode gerar tarefas após autorização');
SELECT ok(NOT has_function_privilege('anon','public.inspect_submit_monitoring_record(uuid,numeric,text,text,text,timestamp with time zone,boolean,text)','EXECUTE'),'anon não submete registos');
SELECT ok(has_function_privilege('authenticated','public.inspect_submit_monitoring_record(uuid,numeric,text,text,text,timestamp with time zone,boolean,text)','EXECUTE'),'authenticated pode submeter por RPC');

SELECT * FROM finish();
ROLLBACK;

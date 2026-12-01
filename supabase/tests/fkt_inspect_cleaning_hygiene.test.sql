-- FKT Inspect — cleaning/hygiene schema, grants and security.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(28);

SELECT ok(to_regclass('public.inspect_cleaning_plans') IS NOT NULL,'Tabela de planos de higienização existe');
SELECT ok(to_regclass('public.inspect_cleaning_assignments') IS NOT NULL,'Tabela de atribuições existe');
SELECT ok(to_regclass('public.inspect_cleaning_schedule_cursors') IS NOT NULL,'Cursor de geração existe');
SELECT ok(to_regclass('public.inspect_cleaning_tasks') IS NOT NULL,'Tabela de tarefas existe');
SELECT ok(to_regclass('public.inspect_cleaning_records') IS NOT NULL,'Tabela de execuções existe');
SELECT ok(to_regclass('public.inspect_cleaning_record_events') IS NOT NULL,'Tabela de eventos existe');

SELECT ok((SELECT bool_and(relrowsecurity) FROM pg_class WHERE oid IN (
 'public.inspect_cleaning_plans'::regclass,'public.inspect_cleaning_assignments'::regclass,
 'public.inspect_cleaning_schedule_cursors'::regclass,'public.inspect_cleaning_tasks'::regclass,
 'public.inspect_cleaning_records'::regclass,'public.inspect_cleaning_record_events'::regclass
)),'RLS activa em todas as tabelas');

SELECT ok(NOT has_table_privilege('anon','public.inspect_cleaning_plans','SELECT'),'anon não consulta planos');
SELECT ok(NOT has_table_privilege('anon','public.inspect_cleaning_records','SELECT'),'anon não consulta execuções');
SELECT ok(NOT has_table_privilege('authenticated','public.inspect_cleaning_records','INSERT'),'Não existe INSERT directo de execuções');
SELECT ok(NOT has_table_privilege('authenticated','public.inspect_cleaning_records','UPDATE'),'Não existe UPDATE directo de execuções');
SELECT ok(NOT has_table_privilege('authenticated','public.inspect_cleaning_records','DELETE'),'Não existe DELETE directo de execuções');
SELECT ok(NOT has_table_privilege('authenticated','public.inspect_cleaning_record_events','INSERT'),'Não existe INSERT directo de eventos');
SELECT ok(NOT has_table_privilege('authenticated','public.inspect_cleaning_tasks','INSERT'),'As tarefas só são geradas por RPC');

SELECT ok(EXISTS(SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='inspect_cleaning_tasks_plan_schedule_unique'),'Geração tem unicidade por plano e instante');
SELECT ok(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_cleaning_records'::regclass AND tgname='inspect_cleaning_records_immutable' AND NOT tgisinternal),'Execuções submetidas têm trigger de imutabilidade');
SELECT ok(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_cleaning_plans'::regclass AND tgname='inspect_cleaning_plans_version_guard' AND NOT tgisinternal),'Planos exigem versão HACCP publicada');

SELECT ok(
 (SELECT pg_get_expr(polqual,polrelid) LIKE '%inspect_has_active_establishment_role%'
   AND pg_get_expr(polqual,polrelid) LIKE '%inspect_can_read_establishment_history%'
   AND pg_get_expr(polqual,polrelid) LIKE '%staff%'
  FROM pg_policy WHERE polrelid='public.inspect_cleaning_tasks'::regclass AND polname='inspect_cleaning_tasks_select'),
 'Tarefas só são visíveis a gestores/responsáveis ou colaboradores com atribuição e função activa'
);
SELECT ok(
 (SELECT pg_get_expr(polqual,polrelid) LIKE '%inspect_has_active_establishment_role%'
   AND pg_get_expr(polqual,polrelid) LIKE '%inspect_can_read_establishment_history%'
   AND pg_get_expr(polqual,polrelid) LIKE '%staff%'
  FROM pg_policy WHERE polrelid='public.inspect_cleaning_records'::regclass AND polname='inspect_cleaning_records_select'),
 'Execuções de colaboradores exigem função activa no estabelecimento'
);
SELECT ok(
 (SELECT pg_get_expr(polqual,polrelid) LIKE '%inspect_has_active_establishment_role%'
   AND pg_get_expr(polqual,polrelid) LIKE '%inspect_can_read_establishment_history%'
   AND pg_get_expr(polqual,polrelid) LIKE '%staff%'
  FROM pg_policy WHERE polrelid='public.inspect_cleaning_record_events'::regclass AND polname='inspect_cleaning_record_events_select'),
 'Histórico de execuções deixa de ser visível após revogação da função'
);


SELECT ok(
 (SELECT pg_get_expr(polqual,polrelid) LIKE '%inspect_can_read_establishment_history%'
   AND pg_get_expr(polqual,polrelid) LIKE '%inspect_has_active_establishment_role%'
  FROM pg_policy WHERE polrelid='public.inspect_cleaning_plans'::regclass AND polname='inspect_cleaning_plans_select'),
 'Planos permitem histórico à gestão e acesso operacional apenas com estado activo'
);
SELECT ok(
 (SELECT pg_get_expr(polqual,polrelid) LIKE '%inspect_can_read_establishment_history%'
   AND pg_get_expr(polqual,polrelid) LIKE '%inspect_has_active_establishment_role%'
  FROM pg_policy WHERE polrelid='public.inspect_cleaning_assignments'::regclass AND polname='inspect_cleaning_assignments_select'),
 'Atribuições não ficam visíveis ao próprio após perder acesso operacional'
);

SELECT ok(to_regprocedure('public.inspect_generate_cleaning_tasks(uuid,timestamp with time zone,timestamp with time zone)') IS NOT NULL,'RPC de geração existe');
SELECT ok(to_regprocedure('public.inspect_submit_cleaning_record(uuid,text,text,text,text,timestamp with time zone,boolean,text)') IS NOT NULL,'RPC de submissão existe');
SELECT ok(to_regprocedure('public.inspect_correct_cleaning_record(uuid,text,text,text,text,text)') IS NOT NULL,'RPC de correcção auditada existe');

SELECT ok(NOT has_function_privilege('anon','public.inspect_generate_cleaning_tasks(uuid,timestamp with time zone,timestamp with time zone)','EXECUTE'),'anon não gera tarefas');
SELECT ok(
 pg_get_functiondef('public.inspect_generate_cleaning_tasks(uuid,timestamp with time zone,timestamp with time zone)'::regprocedure)
   LIKE '%ARRAY[''manager'',''haccp_responsible'']::text[]%'
 AND pg_get_functiondef('public.inspect_generate_cleaning_tasks(uuid,timestamp with time zone,timestamp with time zone)'::regprocedure)
   NOT LIKE '%ARRAY[''manager'',''haccp_responsible'',''staff'']::text[]%',
 'Geração de higienização está limitada a gerente e responsável HACCP'
);
SELECT ok(has_function_privilege('authenticated','public.inspect_submit_cleaning_record(uuid,text,text,text,text,timestamp with time zone,boolean,text)','EXECUTE'),'authenticated submete execuções apenas pela RPC');

SELECT * FROM finish();
ROLLBACK;

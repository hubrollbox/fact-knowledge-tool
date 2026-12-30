-- FKT Inspect — daily monitoring foundation.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(131);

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


-- Behavioural flow: manager configures a control, staff executes it,
-- and manager records a correction without rewriting the original reading.
INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a7100000-0000-4000-8000-000000000001','authenticated','authenticated','inspect-monitor-owner@example.test','{}'::jsonb,now(),now()),
 ('a7100000-0000-4000-8000-000000000002','authenticated','authenticated','inspect-monitor-admin@example.test','{}'::jsonb,now(),now()),
 ('a7100000-0000-4000-8000-000000000003','authenticated','authenticated','inspect-monitor-manager@example.test','{}'::jsonb,now(),now()),
 ('a7100000-0000-4000-8000-000000000004','authenticated','authenticated','inspect-monitor-responsible@example.test','{}'::jsonb,now(),now()),
 ('a7100000-0000-4000-8000-000000000005','authenticated','authenticated','inspect-monitor-staff@example.test','{}'::jsonb,now(),now()),
 ('a7100000-0000-4000-8000-000000000006','authenticated','authenticated','inspect-cleaning-staff@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('b7100000-0000-4000-8000-000000000001','a7100000-0000-4000-8000-000000000001','inspect','Inspect monitoring behaviour');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active)
VALUES ('b7100000-0000-4000-8000-000000000001','inspect',true);

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES
 ('b7100000-0000-4000-8000-000000000001','a7100000-0000-4000-8000-000000000002','editor'),
 ('b7100000-0000-4000-8000-000000000001','a7100000-0000-4000-8000-000000000003','viewer'),
 ('b7100000-0000-4000-8000-000000000001','a7100000-0000-4000-8000-000000000004','viewer'),
 ('b7100000-0000-4000-8000-000000000001','a7100000-0000-4000-8000-000000000005','viewer'),
 ('b7100000-0000-4000-8000-000000000001','a7100000-0000-4000-8000-000000000006','viewer');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000001',true);
INSERT INTO public.inspect_organisations (id,workspace_id,organisation_type,display_name)
VALUES ('c7100000-0000-4000-8000-000000000001','b7100000-0000-4000-8000-000000000001','operator','Organização monitorização');
INSERT INTO public.inspect_establishments (id,inspect_organisation_id,display_name)
VALUES ('d7100000-0000-4000-8000-000000000001','c7100000-0000-4000-8000-000000000001','Restaurante monitorização');

SELECT lives_ok(
 $q$ INSERT INTO public.inspect_establishment_memberships(inspect_organisation_id,establishment_id,user_id,role)
    VALUES('c7100000-0000-4000-8000-000000000001','d7100000-0000-4000-8000-000000000001','a7100000-0000-4000-8000-000000000003','manager') $q$,
 'Admin Core atribui gerente do estabelecimento'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000003',true);
INSERT INTO public.inspect_establishment_memberships(inspect_organisation_id,establishment_id,user_id,role)
VALUES
 ('c7100000-0000-4000-8000-000000000001','d7100000-0000-4000-8000-000000000001','a7100000-0000-4000-8000-000000000004','haccp_responsible'),
 ('c7100000-0000-4000-8000-000000000001','d7100000-0000-4000-8000-000000000001','a7100000-0000-4000-8000-000000000005','staff'),
 ('c7100000-0000-4000-8000-000000000001','d7100000-0000-4000-8000-000000000001','a7100000-0000-4000-8000-000000000006','staff');

SELECT public.inspect_create_haccp_plan(
 'c7100000-0000-4000-8000-000000000001',
 'd7100000-0000-4000-8000-000000000001',
 'MON-01','Plano de monitorização','Plano de teste para monitorização'
);

INSERT INTO public.inspect_processes(inspect_organisation_id,establishment_id,plan_id,plan_version_id,code,name)
SELECT p.inspect_organisation_id,p.establishment_id,p.id,v.id,'PROC-01','Processo teste'
FROM public.inspect_food_safety_plans p JOIN public.inspect_food_safety_plan_versions v ON v.plan_id=p.id
WHERE p.plan_code='MON-01';

INSERT INTO public.inspect_process_steps(inspect_organisation_id,establishment_id,plan_id,plan_version_id,process_id,step_code,name)
SELECT p.inspect_organisation_id,p.establishment_id,p.id,v.id,pr.id,'STEP-01','Etapa teste'
FROM public.inspect_food_safety_plans p
JOIN public.inspect_food_safety_plan_versions v ON v.plan_id=p.id
JOIN public.inspect_processes pr ON pr.plan_version_id=v.id
WHERE p.plan_code='MON-01';

INSERT INTO public.inspect_hazards(inspect_organisation_id,establishment_id,plan_id,plan_version_id,process_step_id,hazard_category,description)
SELECT p.inspect_organisation_id,p.establishment_id,p.id,v.id,s.id,'biological','Perigo teste'
FROM public.inspect_food_safety_plans p
JOIN public.inspect_food_safety_plan_versions v ON v.plan_id=p.id
JOIN public.inspect_process_steps s ON s.plan_version_id=v.id
WHERE p.plan_code='MON-01';

-- A submissão exige avaliação documentada, não apenas a descrição do perigo.
UPDATE public.inspect_hazards
SET severity_basis='Consequência potencial para a segurança alimentar',
    likelihood_basis='Probabilidade avaliada no contexto do processo',
    risk_assessment='Avaliação qualitativa documentada para o cenário de teste',
    significance_decision='significant'
WHERE plan_version_id=(
 SELECT v.id FROM public.inspect_food_safety_plan_versions v
 JOIN public.inspect_food_safety_plans p ON p.id=v.plan_id
 WHERE p.plan_code='MON-01'
);

INSERT INTO public.inspect_control_measures(inspect_organisation_id,establishment_id,plan_id,plan_version_id,hazard_id,measure_type,description,responsible_role,verification_method)
SELECT p.inspect_organisation_id,p.establishment_id,p.id,v.id,h.id,'operational_prerequisite','Medida teste','Responsável HACCP','Verificação documental e registo'
FROM public.inspect_food_safety_plans p
JOIN public.inspect_food_safety_plan_versions v ON v.plan_id=p.id
JOIN public.inspect_hazards h ON h.plan_version_id=v.id
WHERE p.plan_code='MON-01';

INSERT INTO public.inspect_control_parameters(inspect_organisation_id,establishment_id,plan_id,plan_version_id,control_measure_id,parameter_code,parameter_name,comparison_operator,lower_value,unit_code,limit_class,source_reference)
SELECT p.inspect_organisation_id,p.establishment_id,p.id,v.id,m.id,'MON-P01','Parâmetro teste','gte',0,'C','internal','Fonte de teste'
FROM public.inspect_food_safety_plans p
JOIN public.inspect_food_safety_plan_versions v ON v.plan_id=p.id
JOIN public.inspect_control_measures m ON m.plan_version_id=v.id
WHERE p.plan_code='MON-01';

UPDATE public.inspect_food_safety_plan_versions SET valid_from=clock_timestamp()
WHERE plan_id=(SELECT id FROM public.inspect_food_safety_plans WHERE plan_code='MON-01');

SELECT public.inspect_submit_haccp_version(v.id)
FROM public.inspect_food_safety_plan_versions v
JOIN public.inspect_food_safety_plans p ON p.id=v.plan_id
WHERE p.plan_code='MON-01';
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000004',true);
SELECT lives_ok(
 $q$ SELECT public.inspect_approve_publish_haccp_version(v.id)
    FROM public.inspect_food_safety_plan_versions v
    JOIN public.inspect_food_safety_plans p ON p.id=v.plan_id
    WHERE p.plan_code='MON-01' $q$,
 'Responsável HACCP distinto publica a versão de teste'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000003',true);
CREATE TEMP TABLE inspect_monitoring_test_area (id uuid NOT NULL);

WITH inserted_area AS (
 INSERT INTO public.inspect_areas(inspect_organisation_id,establishment_id,code,name)
 VALUES('c7100000-0000-4000-8000-000000000001','d7100000-0000-4000-8000-000000000001','AREA-01','Área teste')
 RETURNING id
)
INSERT INTO inspect_monitoring_test_area(id)
SELECT id FROM inserted_area;

INSERT INTO public.inspect_monitoring_controls(
 inspect_organisation_id,establishment_id,plan_id,plan_version_id,control_measure_id,control_parameter_id,
 area_id,control_code,title,method,frequency_value,frequency_unit,first_due_at,due_window_minutes
)
SELECT p.inspect_organisation_id,p.establishment_id,p.id,v.id,m.id,cp.id,
 (SELECT id FROM inspect_monitoring_test_area),'MON-01','Controlo teste','Medição de teste',1,'minute',
 date_trunc('minute',clock_timestamp())-interval '1 minute',30
FROM public.inspect_food_safety_plans p
JOIN public.inspect_food_safety_plan_versions v ON v.plan_id=p.id AND v.status='published'
JOIN public.inspect_control_measures m ON m.plan_version_id=v.id
JOIN public.inspect_control_parameters cp ON cp.control_measure_id=m.id
WHERE p.plan_code='MON-01';

INSERT INTO public.inspect_monitoring_assignments(inspect_organisation_id,establishment_id,monitoring_control_id,user_id)
SELECT inspect_organisation_id,establishment_id,id,'a7100000-0000-4000-8000-000000000005'
FROM public.inspect_monitoring_controls WHERE control_code='MON-01';
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000005',true);
SELECT throws_ok(
 $q$ SELECT public.inspect_generate_monitoring_tasks('d7100000-0000-4000-8000-000000000001',clock_timestamp(),clock_timestamp()+interval '2 minutes') $q$,
 '42501',NULL,'Colaborador não pode gerar tarefas de monitorização'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000003',true);
SELECT is(
 (SELECT public.inspect_generate_monitoring_tasks('d7100000-0000-4000-8000-000000000001',first_due_at,first_due_at+interval '2 minutes')
  FROM public.inspect_monitoring_controls WHERE control_code='MON-01'),
 3, 'Gerente gera tarefas recorrentes ancoradas na primeira execução'
);
SELECT is(
 (SELECT public.inspect_generate_monitoring_tasks('d7100000-0000-4000-8000-000000000001',first_due_at,first_due_at+interval '2 minutes')
  FROM public.inspect_monitoring_controls WHERE control_code='MON-01'),
 0, 'A geração repetida não duplica tarefas'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000005',true);
SELECT lives_ok(
 $q$ SELECT public.inspect_submit_monitoring_record(
   (SELECT id FROM public.inspect_monitoring_tasks WHERE establishment_id='d7100000-0000-4000-8000-000000000001' AND status='pending' ORDER BY scheduled_for LIMIT 1),
   5,NULL,NULL,'Leitura de teste',clock_timestamp(),false,NULL
 ) $q$,
 'Colaborador atribuído submete uma leitura'
);
SELECT is(
 (SELECT result_status FROM public.inspect_monitoring_records WHERE establishment_id='d7100000-0000-4000-8000-000000000001' LIMIT 1),
 'within_limit', 'A avaliação é calculada no servidor segundo o parâmetro publicado'
);

-- A pending task whose effective deadline has passed must be treated as
-- overdue by the server, even if its status has not yet changed to "missed".
SELECT set_config(
 'test.monitoring_overdue_task_id',
 (SELECT id::text FROM public.inspect_monitoring_tasks
  WHERE establishment_id='d7100000-0000-4000-8000-000000000001'
    AND status='pending'
  ORDER BY scheduled_for DESC LIMIT 1),
 true
);
-- Task scheduling is server-managed; adjust the fixture as the database owner,
-- then restore the assigned staff JWT for the RPC authorization assertions.
RESET ROLE;
UPDATE public.inspect_monitoring_tasks
SET scheduled_for=clock_timestamp()-interval '2 minutes',
    due_until=clock_timestamp()-interval '1 minute'
WHERE id=current_setting('test.monitoring_overdue_task_id')::uuid;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000005',true);
SELECT throws_ok(
 $q$ SELECT public.inspect_submit_monitoring_record(
   current_setting('test.monitoring_overdue_task_id')::uuid,
   5,NULL,NULL,'Tentativa sem registo retroactivo',clock_timestamp(),false,NULL
 ) $q$,
 '22023',NULL,'Tarefa pendente vencida rejeita submissão sem marcação retroactiva'
);
SELECT lives_ok(
 $q$ SELECT public.inspect_submit_monitoring_record(
   current_setting('test.monitoring_overdue_task_id')::uuid,
   5,NULL,NULL,'Execução retroactiva justificada',
   clock_timestamp()-interval '10 minutes',true,'Execução efectuada no momento indicado pelo operador'
 ) $q$,
 'Tarefa pendente vencida aceita submissão retroactiva justificada'
);
SELECT is(
 (SELECT is_retroactive FROM public.inspect_monitoring_records
  WHERE task_id=current_setting('test.monitoring_overdue_task_id')::uuid),
 true,'O registo da tarefa vencida conserva a marcação retroactiva'
);
SELECT is(
 (SELECT retroactive_reason FROM public.inspect_monitoring_records
  WHERE task_id=current_setting('test.monitoring_overdue_task_id')::uuid),
 'Execução efectuada no momento indicado pelo operador',
 'O registo conserva a justificação retroactiva'
);

-- Evidence upload authorization follows the record's Inspect role, not Core ownership.
SELECT ok(
 private.inspect_can_access_record_evidence(
   'monitoring',(SELECT id FROM public.inspect_monitoring_records
     WHERE establishment_id='d7100000-0000-4000-8000-000000000001' LIMIT 1)
 ),
 'Colaborador autor do registo pode anexar evidência'
);
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000003',true);
SELECT ok(
 private.inspect_can_access_record_evidence(
   'monitoring',(SELECT id FROM public.inspect_monitoring_records
     WHERE establishment_id='d7100000-0000-4000-8000-000000000001' LIMIT 1)
 ),
 'Gerente do estabelecimento pode anexar evidência a qualquer registo'
);
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000004',true);
SELECT ok(
 private.inspect_can_access_record_evidence(
   'monitoring',(SELECT id FROM public.inspect_monitoring_records
     WHERE establishment_id='d7100000-0000-4000-8000-000000000001' LIMIT 1)
 ),
 'Responsável HACCP do estabelecimento pode anexar evidência'
);
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000001',true);
SELECT ok(
 NOT private.inspect_can_access_record_evidence(
   'monitoring',(SELECT id FROM public.inspect_monitoring_records
     WHERE establishment_id='d7100000-0000-4000-8000-000000000001' LIMIT 1)
 ),
 'Owner Core sem função Inspect não pode anexar evidência'
);
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000002',true);
SELECT ok(
 NOT private.inspect_can_access_record_evidence(
   'monitoring',(SELECT id FROM public.inspect_monitoring_records
     WHERE establishment_id='d7100000-0000-4000-8000-000000000001' LIMIT 1)
 ),
 'Editor Core sem função Inspect não pode anexar evidência'
);
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000006',true);
SELECT ok(
 NOT private.inspect_can_access_record_evidence(
   'monitoring',(SELECT id FROM public.inspect_monitoring_records
     WHERE establishment_id='d7100000-0000-4000-8000-000000000001' LIMIT 1)
 ),
 'Colaborador de outra função Inspect não pode anexar evidência ao registo'
);
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000005',true);
SELECT throws_ok(
 $q$ SELECT public.inspect_correct_monitoring_record(
   (SELECT id FROM public.inspect_monitoring_records WHERE establishment_id='d7100000-0000-4000-8000-000000000001' LIMIT 1),
   -1,NULL,NULL,'Tentativa de correcção pelo colaborador'
 ) $q$,
 '42501', NULL, 'Colaborador não pode corrigir o registo'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000003',true);
SELECT lives_ok(
 $q$ SELECT public.inspect_correct_monitoring_record(
   (SELECT id FROM public.inspect_monitoring_records WHERE establishment_id='d7100000-0000-4000-8000-000000000001' LIMIT 1),
   -1,NULL,'Correcção de teste','Motivo de correcção'
 ) $q$,
 'Gerente corrige por evento append-only'
);
SELECT is(
 (SELECT observed_value FROM public.inspect_monitoring_records WHERE establishment_id='d7100000-0000-4000-8000-000000000001' LIMIT 1),
 5::numeric, 'A correcção não altera o valor original'
);
SELECT is(
 (SELECT new_value->>'observed_value' FROM public.inspect_monitoring_record_events
   WHERE establishment_id='d7100000-0000-4000-8000-000000000001' AND event_type='corrected' ORDER BY occurred_at DESC LIMIT 1),
 '-1', 'O evento conserva o novo valor corrigido'
);
SELECT is(
 (SELECT new_value->>'result_status' FROM public.inspect_monitoring_record_events
   WHERE establishment_id='d7100000-0000-4000-8000-000000000001' AND event_type='corrected' ORDER BY occurred_at DESC LIMIT 1),
 'deviation', 'A correcção reavalia o resultado contra o parâmetro'
);
RESET ROLE;


-- Issue #216: a historical monitoring assignment must not outlive the
-- user's active Inspect staff role for SELECT access.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000005',true);
SELECT ok((SELECT count(*) FROM public.inspect_monitoring_tasks
 WHERE establishment_id='d7100000-0000-4000-8000-000000000001') > 0,
 'Colaborador activo y atribuído consulta tarefas');
SELECT ok((SELECT count(*) FROM public.inspect_monitoring_records
 WHERE establishment_id='d7100000-0000-4000-8000-000000000001') > 0,
 'Autor com função activa consulta os seus registos');
SELECT ok((SELECT count(*) FROM public.inspect_monitoring_record_events
 WHERE establishment_id='d7100000-0000-4000-8000-000000000001') > 0,
 'Autor com função activa consulta o histórico dos seus registos');
RESET ROLE;

-- The manager terminates the staff role. The temporal control assignment is
-- intentionally retained to prove that it cannot restore SELECT access.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000003',true);
SELECT lives_ok(
 $q$ UPDATE public.inspect_establishment_memberships
     SET valid_until=clock_timestamp()
     WHERE inspect_organisation_id='c7100000-0000-4000-8000-000000000001'
       AND establishment_id='d7100000-0000-4000-8000-000000000001'
       AND user_id='a7100000-0000-4000-8000-000000000005'
       AND role='staff' AND valid_until IS NULL $q$,
 'Gerente termina a função Inspect do colaborador');
SELECT is(
 (SELECT count(*) FROM public.inspect_establishment_memberships
  WHERE establishment_id='d7100000-0000-4000-8000-000000000001'
    AND user_id='a7100000-0000-4000-8000-000000000005'
    AND role='staff' AND valid_until IS NOT NULL),
 1::bigint,'A função do colaborador fica terminada');
SELECT is(
 (SELECT count(*) FROM public.inspect_monitoring_assignments
  WHERE establishment_id='d7100000-0000-4000-8000-000000000001'
    AND user_id='a7100000-0000-4000-8000-000000000005'
    AND valid_until IS NULL),
 1::bigint,'A atribuição temporal permanece activa para testar a revogação efectiva');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000005',true);
SELECT is((SELECT count(*) FROM public.inspect_monitoring_tasks
 WHERE establishment_id='d7100000-0000-4000-8000-000000000001'),0::bigint,
 'Após terminar a função, o colaborador deixa de consultar tarefas');
SELECT is((SELECT count(*) FROM public.inspect_monitoring_records
 WHERE establishment_id='d7100000-0000-4000-8000-000000000001'),0::bigint,
 'Após terminar a função, o autor deixa de consultar registos');
SELECT is((SELECT count(*) FROM public.inspect_monitoring_record_events
 WHERE establishment_id='d7100000-0000-4000-8000-000000000001'),0::bigint,
 'Após terminar a função, o autor deixa de consultar eventos');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000003',true);
SELECT ok((SELECT count(*) FROM public.inspect_monitoring_tasks
 WHERE establishment_id='d7100000-0000-4000-8000-000000000001') > 0,
 'Gerente mantém acesso de gestão às tarefas');
SELECT ok((SELECT count(*) FROM public.inspect_monitoring_records
 WHERE establishment_id='d7100000-0000-4000-8000-000000000001') > 0,
 'Gerente mantém acesso de gestão aos registos');
SELECT ok((SELECT count(*) FROM public.inspect_monitoring_record_events
 WHERE establishment_id='d7100000-0000-4000-8000-000000000001') > 0,
 'Gerente mantém acesso de gestão aos eventos');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000004',true);
SELECT ok((SELECT count(*) FROM public.inspect_monitoring_tasks
 WHERE establishment_id='d7100000-0000-4000-8000-000000000001') > 0,
 'Responsável HACCP mantém acesso de gestão às tarefas');
SELECT ok((SELECT count(*) FROM public.inspect_monitoring_records
 WHERE establishment_id='d7100000-0000-4000-8000-000000000001') > 0,
 'Responsável HACCP mantém acesso de gestão aos registos');
SELECT ok((SELECT count(*) FROM public.inspect_monitoring_record_events
 WHERE establishment_id='d7100000-0000-4000-8000-000000000001') > 0,
 'Responsável HACCP mantém acesso de gestão aos eventos');
RESET ROLE;


-- Lifecycle-state behaviour: management keeps historical SELECT, but generation
-- is rejected as soon as the organisation or establishment is not active.
UPDATE public.inspect_organisations SET status='suspended'
WHERE id='c7100000-0000-4000-8000-000000000001';

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000003',true);
SELECT ok((SELECT count(*) FROM public.inspect_monitoring_controls WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Gerente consulta controlos históricos com organização suspensa');
SELECT ok((SELECT count(*) FROM public.inspect_monitoring_tasks WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Gerente consulta tarefas históricas com organização suspensa');
SELECT ok((SELECT count(*) FROM public.inspect_monitoring_records WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Gerente consulta registos históricos com organização suspensa');
SELECT ok((SELECT count(*) FROM public.inspect_monitoring_record_events WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Gerente consulta eventos históricos com organização suspensa');
SELECT throws_ok(
 $q$ SELECT public.inspect_generate_monitoring_tasks('d7100000-0000-4000-8000-000000000001',clock_timestamp(),clock_timestamp()+interval '1 day') $q$,
 '42501',NULL,'Organização suspensa bloqueia geração de tarefas');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000004',true);
SELECT ok((SELECT count(*) FROM public.inspect_monitoring_controls WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Responsável HACCP consulta controlos históricos com organização suspensa');
SELECT ok((SELECT count(*) FROM public.inspect_monitoring_tasks WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Responsável HACCP consulta tarefas históricas com organização suspensa');
SELECT ok((SELECT count(*) FROM public.inspect_monitoring_records WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Responsável HACCP consulta registos históricos com organização suspensa');
SELECT ok((SELECT count(*) FROM public.inspect_monitoring_record_events WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Responsável HACCP consulta eventos históricos com organização suspensa');
RESET ROLE;

UPDATE public.inspect_organisations SET status='active'
WHERE id='c7100000-0000-4000-8000-000000000001';
UPDATE public.inspect_establishments SET status='inactive'
WHERE id='d7100000-0000-4000-8000-000000000001';

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000003',true);
SELECT ok((SELECT count(*) FROM public.inspect_monitoring_controls WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Gerente consulta controlos históricos com estabelecimento inactivo');
SELECT ok((SELECT count(*) FROM public.inspect_monitoring_tasks WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Gerente consulta tarefas históricas com estabelecimento inactivo');
SELECT ok((SELECT count(*) FROM public.inspect_monitoring_records WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Gerente consulta registos históricos com estabelecimento inactivo');
SELECT ok((SELECT count(*) FROM public.inspect_monitoring_record_events WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Gerente consulta eventos históricos com estabelecimento inactivo');
SELECT throws_ok(
 $q$ SELECT public.inspect_generate_monitoring_tasks('d7100000-0000-4000-8000-000000000001',clock_timestamp(),clock_timestamp()+interval '1 day') $q$,
 '42501',NULL,'Estabelecimento inactivo bloqueia geração de tarefas');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000004',true);
SELECT ok((SELECT count(*) FROM public.inspect_monitoring_controls WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Responsável HACCP consulta controlos históricos com estabelecimento inactivo');
SELECT ok((SELECT count(*) FROM public.inspect_monitoring_tasks WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Responsável HACCP consulta tarefas históricas com estabelecimento inactivo');
SELECT ok((SELECT count(*) FROM public.inspect_monitoring_records WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Responsável HACCP consulta registos históricos com estabelecimento inactivo');
SELECT ok((SELECT count(*) FROM public.inspect_monitoring_record_events WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Responsável HACCP consulta eventos históricos com estabelecimento inactivo');
RESET ROLE;
UPDATE public.inspect_establishments SET status='active'
WHERE id='d7100000-0000-4000-8000-000000000001';


-- Cleaning/hygiene behavioural lifecycle fixture using the published HACCP
-- version and area created above.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000003',true);
INSERT INTO public.inspect_cleaning_plans(
 inspect_organisation_id,establishment_id,plan_id,plan_version_id,area_id,
 code,name,method,products_description,frequency_value,frequency_unit,first_due_at,due_window_minutes
)
SELECT p.inspect_organisation_id,p.establishment_id,p.id,v.id,
 (SELECT id FROM inspect_monitoring_test_area),
 'CLN-01','Plano de higienização teste','Limpeza manual de teste','Produto de teste',
 1,'minute',clock_timestamp()-interval '1 minute',30
FROM public.inspect_food_safety_plans p
JOIN public.inspect_food_safety_plan_versions v ON v.plan_id=p.id AND v.status='published'
WHERE p.plan_code='MON-01';
SELECT is((SELECT count(*)::integer FROM public.inspect_cleaning_plans WHERE code='CLN-01'),1,
 'Gerente cria plano de higienização para versão HACCP publicada');
INSERT INTO public.inspect_cleaning_assignments(
 inspect_organisation_id,establishment_id,cleaning_plan_id,user_id
)
SELECT inspect_organisation_id,establishment_id,id,'a7100000-0000-4000-8000-000000000006'
FROM public.inspect_cleaning_plans WHERE code='CLN-01';
SELECT is((SELECT count(*)::integer FROM public.inspect_cleaning_assignments
 WHERE user_id='a7100000-0000-4000-8000-000000000006'),1,
 'Gerente atribui o plano ao colaborador activo');
SELECT public.inspect_generate_cleaning_tasks(
 'd7100000-0000-4000-8000-000000000001',
 clock_timestamp()-interval '2 minutes',
 clock_timestamp()+interval '1 minute'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000006',true);
SELECT ok((SELECT count(*) FROM public.inspect_cleaning_tasks
 WHERE establishment_id='d7100000-0000-4000-8000-000000000001' AND status='pending')>0,
 'Colaborador atribuído consulta tarefas de higienização activas');
SELECT public.inspect_submit_cleaning_record(
 (SELECT id FROM public.inspect_cleaning_tasks
  WHERE establishment_id='d7100000-0000-4000-8000-000000000001' AND status='pending'
  ORDER BY scheduled_for LIMIT 1),
 'completed','Produto de teste','Limpeza manual','Execução de teste',
 clock_timestamp(),false,NULL
);
SELECT ok((SELECT count(*) FROM public.inspect_cleaning_records
 WHERE establishment_id='d7100000-0000-4000-8000-000000000001'
   AND performed_by='a7100000-0000-4000-8000-000000000006')>0,
 'Colaborador consulta execução de higienização que submeteu');
SELECT ok((SELECT count(*) FROM public.inspect_cleaning_record_events
 WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Colaborador consulta eventos da sua execução');
RESET ROLE;

-- Revoking the Inspect membership must revoke cleaning access even while the
-- temporal cleaning assignment remains active. Ensure a pending task exists so
-- the post-revocation submission assertion reaches the authorization check.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000003',true);
SELECT public.inspect_generate_cleaning_tasks(
 'd7100000-0000-4000-8000-000000000001',
 clock_timestamp(),
 clock_timestamp()+interval '5 minutes'
);
SELECT ok((SELECT count(*) FROM public.inspect_cleaning_tasks
 WHERE establishment_id='d7100000-0000-4000-8000-000000000001' AND status='pending')>0,
 'Existe tarefa pendente antes da revogação para testar bloqueio da submissão');
SELECT set_config(
 'test.cleaning_pending_task_id',
 (SELECT id::text FROM public.inspect_cleaning_tasks
  WHERE establishment_id='d7100000-0000-4000-8000-000000000001' AND status='pending'
  ORDER BY scheduled_for LIMIT 1),
 true
);
SELECT lives_ok(
 $q$ UPDATE public.inspect_establishment_memberships
     SET valid_until=clock_timestamp()
     WHERE inspect_organisation_id='c7100000-0000-4000-8000-000000000001'
       AND establishment_id='d7100000-0000-4000-8000-000000000001'
       AND user_id='a7100000-0000-4000-8000-000000000006'
       AND role='staff' AND valid_until IS NULL $q$,
 'Gerente termina a função Inspect do colaborador de higienização'
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_establishment_memberships
  WHERE establishment_id='d7100000-0000-4000-8000-000000000001'
   AND user_id='a7100000-0000-4000-8000-000000000006'
   AND role='staff' AND valid_until IS NOT NULL),
 1,'A função Inspect do colaborador fica terminada'
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_cleaning_assignments
  WHERE establishment_id='d7100000-0000-4000-8000-000000000001'
   AND user_id='a7100000-0000-4000-8000-000000000006'
   AND valid_until IS NULL),
 1,'A atribuição de higienização permanece activa para testar revogação por membership'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000006',true);
SELECT is((SELECT count(*)::integer FROM public.inspect_cleaning_plans
 WHERE establishment_id='d7100000-0000-4000-8000-000000000001'),0,
 'Após terminar a função, o colaborador deixa de consultar planos');
SELECT is((SELECT count(*)::integer FROM public.inspect_cleaning_assignments
 WHERE establishment_id='d7100000-0000-4000-8000-000000000001'),0,
 'Após terminar a função, o colaborador deixa de consultar atribuições');
SELECT is((SELECT count(*)::integer FROM public.inspect_cleaning_tasks
 WHERE establishment_id='d7100000-0000-4000-8000-000000000001'),0,
 'Após terminar a função, o colaborador deixa de consultar tarefas');
SELECT is((SELECT count(*)::integer FROM public.inspect_cleaning_records
 WHERE establishment_id='d7100000-0000-4000-8000-000000000001'),0,
 'Após terminar a função, o colaborador deixa de consultar execuções');
SELECT is((SELECT count(*)::integer FROM public.inspect_cleaning_record_events
 WHERE establishment_id='d7100000-0000-4000-8000-000000000001'),0,
 'Após terminar a função, o colaborador deixa de consultar eventos');
SELECT throws_ok(
 $q$ SELECT public.inspect_generate_cleaning_tasks('d7100000-0000-4000-8000-000000000001',clock_timestamp(),clock_timestamp()+interval '1 day') $q$,
 '42501',NULL,'Função terminada bloqueia geração de tarefas de higienização'
);
SELECT throws_ok(
 $q$ SELECT public.inspect_submit_cleaning_record(
   current_setting('test.cleaning_pending_task_id')::uuid,
   'completed','Produto','Método','Tentativa após revogação',clock_timestamp(),false,NULL
 ) $q$,
 '42501',NULL,'Função terminada bloqueia submissão apesar da atribuição activa'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000003',true);
SELECT ok((SELECT count(*) FROM public.inspect_cleaning_plans
 WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Gerente mantém leitura dos planos após revogação do colaborador');
SELECT ok((SELECT count(*) FROM public.inspect_cleaning_assignments
 WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Gerente mantém leitura das atribuições após revogação do colaborador');
SELECT ok((SELECT count(*) FROM public.inspect_cleaning_tasks
 WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Gerente mantém leitura das tarefas após revogação do colaborador');
SELECT ok((SELECT count(*) FROM public.inspect_cleaning_records
 WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Gerente mantém leitura das execuções após revogação do colaborador');
SELECT ok((SELECT count(*) FROM public.inspect_cleaning_record_events
 WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Gerente mantém leitura dos eventos após revogação do colaborador');
RESET ROLE;

-- Suspended organisation: management retains history; staff loses access and
-- all operational RPCs are denied.
UPDATE public.inspect_organisations SET status='suspended'
WHERE id='c7100000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000003',true);
SELECT ok((SELECT count(*) FROM public.inspect_cleaning_plans WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Gerente consulta planos de higienização com organização suspensa');
SELECT ok((SELECT count(*) FROM public.inspect_cleaning_assignments WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Gerente consulta atribuições de higienização com organização suspensa');
SELECT ok((SELECT count(*) FROM public.inspect_cleaning_tasks WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Gerente consulta tarefas de higienização com organização suspensa');
SELECT ok((SELECT count(*) FROM public.inspect_cleaning_records WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Gerente consulta execuções de higienização com organização suspensa');
SELECT ok((SELECT count(*) FROM public.inspect_cleaning_record_events WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Gerente consulta eventos de higienização com organização suspensa');
SELECT throws_ok(
 $q$ SELECT public.inspect_generate_cleaning_tasks('d7100000-0000-4000-8000-000000000001',clock_timestamp(),clock_timestamp()+interval '1 day') $q$,
 '42501',NULL,'Organização suspensa bloqueia geração de tarefas de higienização');
SELECT throws_ok(
 $q$ SELECT public.inspect_submit_cleaning_record((SELECT id FROM public.inspect_cleaning_tasks WHERE status='pending' LIMIT 1),'completed','Produto','Método','Teste',clock_timestamp(),false,NULL) $q$,
 '42501',NULL,'Organização suspensa bloqueia submissão de execução');
SELECT throws_ok(
 $q$ SELECT public.inspect_correct_cleaning_record((SELECT id FROM public.inspect_cleaning_records LIMIT 1),'completed','Produto','Método','Correcção','Motivo') $q$,
 '42501',NULL,'Organização suspensa bloqueia correcção de execução');
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000006',true);
SELECT is((SELECT count(*)::integer FROM public.inspect_cleaning_plans),0,
 'Colaborador deixa de consultar planos com organização suspensa');
SELECT is((SELECT count(*)::integer FROM public.inspect_cleaning_assignments),0,
 'Colaborador deixa de consultar atribuições com organização suspensa');
SELECT is((SELECT count(*)::integer FROM public.inspect_cleaning_tasks),0,
 'Colaborador deixa de consultar tarefas com organização suspensa');
SELECT is((SELECT count(*)::integer FROM public.inspect_cleaning_records),0,
 'Colaborador deixa de consultar execuções com organização suspensa');
SELECT is((SELECT count(*)::integer FROM public.inspect_cleaning_record_events),0,
 'Colaborador deixa de consultar eventos com organização suspensa');
RESET ROLE;

UPDATE public.inspect_organisations SET status='active'
WHERE id='c7100000-0000-4000-8000-000000000001';
UPDATE public.inspect_establishments SET status='inactive'
WHERE id='d7100000-0000-4000-8000-000000000001';

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000003',true);
SELECT ok((SELECT count(*) FROM public.inspect_cleaning_plans WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Gerente consulta planos de higienização com estabelecimento inactivo');
SELECT ok((SELECT count(*) FROM public.inspect_cleaning_assignments WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Gerente consulta atribuições de higienização com estabelecimento inactivo');
SELECT ok((SELECT count(*) FROM public.inspect_cleaning_tasks WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Gerente consulta tarefas de higienização com estabelecimento inactivo');
SELECT ok((SELECT count(*) FROM public.inspect_cleaning_records WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Gerente consulta execuções de higienização com estabelecimento inactivo');
SELECT ok((SELECT count(*) FROM public.inspect_cleaning_record_events WHERE establishment_id='d7100000-0000-4000-8000-000000000001')>0,
 'Gerente consulta eventos de higienização com estabelecimento inactivo');
SELECT throws_ok(
 $q$ SELECT public.inspect_generate_cleaning_tasks('d7100000-0000-4000-8000-000000000001',clock_timestamp(),clock_timestamp()+interval '1 day') $q$,
 '42501',NULL,'Estabelecimento inactivo bloqueia geração de tarefas de higienização');
SELECT throws_ok(
 $q$ SELECT public.inspect_submit_cleaning_record((SELECT id FROM public.inspect_cleaning_tasks WHERE status='pending' LIMIT 1),'completed','Produto','Método','Teste',clock_timestamp(),false,NULL) $q$,
 '42501',NULL,'Estabelecimento inactivo bloqueia submissão de execução');
SELECT throws_ok(
 $q$ SELECT public.inspect_correct_cleaning_record((SELECT id FROM public.inspect_cleaning_records LIMIT 1),'completed','Produto','Método','Correcção','Motivo') $q$,
 '42501',NULL,'Estabelecimento inactivo bloqueia correcção de execução');
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000006',true);
SELECT is((SELECT count(*)::integer FROM public.inspect_cleaning_plans),0,
 'Colaborador deixa de consultar planos com estabelecimento inactivo');
SELECT is((SELECT count(*)::integer FROM public.inspect_cleaning_assignments),0,
 'Colaborador deixa de consultar atribuições com estabelecimento inactivo');
SELECT is((SELECT count(*)::integer FROM public.inspect_cleaning_tasks),0,
 'Colaborador deixa de consultar tarefas com estabelecimento inactivo');
SELECT is((SELECT count(*)::integer FROM public.inspect_cleaning_records),0,
 'Colaborador deixa de consultar execuções com estabelecimento inactivo');
SELECT is((SELECT count(*)::integer FROM public.inspect_cleaning_record_events),0,
 'Colaborador deixa de consultar eventos com estabelecimento inactivo');
RESET ROLE;
UPDATE public.inspect_establishments SET status='active'
WHERE id='d7100000-0000-4000-8000-000000000001';

SELECT * FROM finish();
ROLLBACK;

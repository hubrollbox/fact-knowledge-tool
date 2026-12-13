-- Cross-organisation isolation for operational cleaning plans.
-- Managers in the same workspace must only see the establishments to which
-- they have an active Inspect role. A workspace viewer without an Inspect
-- membership must see no operational cleaning plans.

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(6);

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a7300000-0000-4000-8000-000000000001','authenticated','authenticated','inspect-isolation-owner@example.test','{}'::jsonb,now(),now()),
 ('a7300000-0000-4000-8000-000000000002','authenticated','authenticated','inspect-isolation-manager-a@example.test','{}'::jsonb,now(),now()),
 ('a7300000-0000-4000-8000-000000000003','authenticated','authenticated','inspect-isolation-responsible-a@example.test','{}'::jsonb,now(),now()),
 ('a7300000-0000-4000-8000-000000000004','authenticated','authenticated','inspect-isolation-manager-b@example.test','{}'::jsonb,now(),now()),
 ('a7300000-0000-4000-8000-000000000005','authenticated','authenticated','inspect-isolation-responsible-b@example.test','{}'::jsonb,now(),now()),
 ('a7300000-0000-4000-8000-000000000006','authenticated','authenticated','inspect-isolation-viewer@example.test','{}'::jsonb,now(),now()),
 ('a7300000-0000-4000-8000-000000000007','authenticated','authenticated','inspect-isolation-owner-b@example.test','{}'::jsonb,now(),now()),
 ('a7300000-0000-4000-8000-000000000008','authenticated','authenticated','inspect-isolation-staff-a@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES
 ('b7300000-0000-4000-8000-000000000001','a7300000-0000-4000-8000-000000000001','inspect','Inspect isolation workspace A'),
 ('b7300000-0000-4000-8000-000000000002','a7300000-0000-4000-8000-000000000007','inspect','Inspect isolation workspace B');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active)
VALUES ('b7300000-0000-4000-8000-000000000001','inspect',true),
('b7300000-0000-4000-8000-000000000002','inspect',true);

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES
 ('b7300000-0000-4000-8000-000000000001','a7300000-0000-4000-8000-000000000002','viewer'),
 ('b7300000-0000-4000-8000-000000000001','a7300000-0000-4000-8000-000000000003','viewer'),
 ('b7300000-0000-4000-8000-000000000002','a7300000-0000-4000-8000-000000000004','viewer'),
 ('b7300000-0000-4000-8000-000000000002','a7300000-0000-4000-8000-000000000005','viewer'),
 ('b7300000-0000-4000-8000-000000000001','a7300000-0000-4000-8000-000000000006','viewer'),
 ('b7300000-0000-4000-8000-000000000001','a7300000-0000-4000-8000-000000000008','viewer');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7300000-0000-4000-8000-000000000001',true);
INSERT INTO public.inspect_organisations (id,workspace_id,organisation_type,display_name)
VALUES ('c7300000-0000-4000-8000-000000000001','b7300000-0000-4000-8000-000000000001','operator','Operador A');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7300000-0000-4000-8000-000000000007',true);
INSERT INTO public.inspect_organisations (id,workspace_id,organisation_type,display_name)
VALUES ('c7300000-0000-4000-8000-000000000002','b7300000-0000-4000-8000-000000000002','operator','Operador B');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7300000-0000-4000-8000-000000000001',true);
INSERT INTO public.inspect_establishments (id,inspect_organisation_id,display_name)
VALUES ('d7300000-0000-4000-8000-000000000001','c7300000-0000-4000-8000-000000000001','Restaurante A');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7300000-0000-4000-8000-000000000007',true);
INSERT INTO public.inspect_establishments (id,inspect_organisation_id,display_name)
VALUES ('d7300000-0000-4000-8000-000000000002','c7300000-0000-4000-8000-000000000002','Restaurante B');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7300000-0000-4000-8000-000000000001',true);
INSERT INTO public.inspect_establishment_memberships(inspect_organisation_id,establishment_id,user_id,role)
VALUES ('c7300000-0000-4000-8000-000000000001','d7300000-0000-4000-8000-000000000001','a7300000-0000-4000-8000-000000000002','manager');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7300000-0000-4000-8000-000000000002',true);
INSERT INTO public.inspect_establishment_memberships(inspect_organisation_id,establishment_id,user_id,role)
VALUES ('c7300000-0000-4000-8000-000000000001','d7300000-0000-4000-8000-000000000001','a7300000-0000-4000-8000-000000000003','haccp_responsible');
SELECT public.inspect_create_haccp_plan('c7300000-0000-4000-8000-000000000001','d7300000-0000-4000-8000-000000000001','ISO-A','Plano HACCP A','Cenário de isolamento A');
INSERT INTO public.inspect_processes(inspect_organisation_id,establishment_id,plan_id,plan_version_id,code,name)
SELECT p.inspect_organisation_id,p.establishment_id,p.id,v.id,'PROC-A','Processo A'
FROM public.inspect_food_safety_plans p JOIN public.inspect_food_safety_plan_versions v ON v.plan_id=p.id
WHERE p.plan_code='ISO-A';
INSERT INTO public.inspect_process_steps(inspect_organisation_id,establishment_id,plan_id,plan_version_id,process_id,step_code,name)
SELECT p.inspect_organisation_id,p.establishment_id,p.id,v.id,pr.id,'STEP-A','Etapa A'
FROM public.inspect_food_safety_plans p JOIN public.inspect_food_safety_plan_versions v ON v.plan_id=p.id
JOIN public.inspect_processes pr ON pr.plan_version_id=v.id WHERE p.plan_code='ISO-A';
INSERT INTO public.inspect_hazards(inspect_organisation_id,establishment_id,plan_id,plan_version_id,process_step_id,hazard_category,description,severity_basis,likelihood_basis,risk_assessment,significance_decision)
SELECT p.inspect_organisation_id,p.establishment_id,p.id,v.id,s.id,'biological','Perigo A','Base de severidade A','Base de probabilidade A','Avaliação documentada A','significant'
FROM public.inspect_food_safety_plans p JOIN public.inspect_food_safety_plan_versions v ON v.plan_id=p.id
JOIN public.inspect_process_steps s ON s.plan_version_id=v.id WHERE p.plan_code='ISO-A';
INSERT INTO public.inspect_control_measures(inspect_organisation_id,establishment_id,plan_id,plan_version_id,hazard_id,measure_type,description,responsible_role,verification_method)
SELECT p.inspect_organisation_id,p.establishment_id,p.id,v.id,h.id,'operational_prerequisite','Medida A','Responsável HACCP','Verificação A'
FROM public.inspect_food_safety_plans p JOIN public.inspect_food_safety_plan_versions v ON v.plan_id=p.id
JOIN public.inspect_hazards h ON h.plan_version_id=v.id WHERE p.plan_code='ISO-A';
INSERT INTO public.inspect_control_parameters(inspect_organisation_id,establishment_id,plan_id,plan_version_id,control_measure_id,parameter_code,parameter_name,comparison_operator,lower_value,unit_code,limit_class,source_reference)
SELECT p.inspect_organisation_id,p.establishment_id,p.id,v.id,m.id,'PAR-A','Temperatura A','gte',0,'C','internal','Procedimento interno A'
FROM public.inspect_food_safety_plans p JOIN public.inspect_food_safety_plan_versions v ON v.plan_id=p.id
JOIN public.inspect_control_measures m ON m.plan_version_id=v.id WHERE p.plan_code='ISO-A';
UPDATE public.inspect_food_safety_plan_versions SET valid_from=clock_timestamp()
WHERE plan_id=(SELECT id FROM public.inspect_food_safety_plans WHERE plan_code='ISO-A');
SELECT public.inspect_submit_haccp_version(v.id)
FROM public.inspect_food_safety_plan_versions v JOIN public.inspect_food_safety_plans p ON p.id=v.plan_id
WHERE p.plan_code='ISO-A';
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7300000-0000-4000-8000-000000000003',true);
SELECT public.inspect_approve_publish_haccp_version(v.id)
FROM public.inspect_food_safety_plan_versions v JOIN public.inspect_food_safety_plans p ON p.id=v.plan_id
WHERE p.plan_code='ISO-A';
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7300000-0000-4000-8000-000000000007',true);
INSERT INTO public.inspect_establishment_memberships(inspect_organisation_id,establishment_id,user_id,role)
VALUES ('c7300000-0000-4000-8000-000000000002','d7300000-0000-4000-8000-000000000002','a7300000-0000-4000-8000-000000000004','manager');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7300000-0000-4000-8000-000000000004',true);
INSERT INTO public.inspect_establishment_memberships(inspect_organisation_id,establishment_id,user_id,role)
VALUES ('c7300000-0000-4000-8000-000000000002','d7300000-0000-4000-8000-000000000002','a7300000-0000-4000-8000-000000000005','haccp_responsible');
SELECT public.inspect_create_haccp_plan('c7300000-0000-4000-8000-000000000002','d7300000-0000-4000-8000-000000000002','ISO-B','Plano HACCP B','Cenário de isolamento B');
INSERT INTO public.inspect_processes(inspect_organisation_id,establishment_id,plan_id,plan_version_id,code,name)
SELECT p.inspect_organisation_id,p.establishment_id,p.id,v.id,'PROC-B','Processo B'
FROM public.inspect_food_safety_plans p JOIN public.inspect_food_safety_plan_versions v ON v.plan_id=p.id
WHERE p.plan_code='ISO-B';
INSERT INTO public.inspect_process_steps(inspect_organisation_id,establishment_id,plan_id,plan_version_id,process_id,step_code,name)
SELECT p.inspect_organisation_id,p.establishment_id,p.id,v.id,pr.id,'STEP-B','Etapa B'
FROM public.inspect_food_safety_plans p JOIN public.inspect_food_safety_plan_versions v ON v.plan_id=p.id
JOIN public.inspect_processes pr ON pr.plan_version_id=v.id WHERE p.plan_code='ISO-B';
INSERT INTO public.inspect_hazards(inspect_organisation_id,establishment_id,plan_id,plan_version_id,process_step_id,hazard_category,description,severity_basis,likelihood_basis,risk_assessment,significance_decision)
SELECT p.inspect_organisation_id,p.establishment_id,p.id,v.id,s.id,'biological','Perigo B','Base de severidade B','Base de probabilidade B','Avaliação documentada B','significant'
FROM public.inspect_food_safety_plans p JOIN public.inspect_food_safety_plan_versions v ON v.plan_id=p.id
JOIN public.inspect_process_steps s ON s.plan_version_id=v.id WHERE p.plan_code='ISO-B';
INSERT INTO public.inspect_control_measures(inspect_organisation_id,establishment_id,plan_id,plan_version_id,hazard_id,measure_type,description,responsible_role,verification_method)
SELECT p.inspect_organisation_id,p.establishment_id,p.id,v.id,h.id,'operational_prerequisite','Medida B','Responsável HACCP','Verificação B'
FROM public.inspect_food_safety_plans p JOIN public.inspect_food_safety_plan_versions v ON v.plan_id=p.id
JOIN public.inspect_hazards h ON h.plan_version_id=v.id WHERE p.plan_code='ISO-B';
INSERT INTO public.inspect_control_parameters(inspect_organisation_id,establishment_id,plan_id,plan_version_id,control_measure_id,parameter_code,parameter_name,comparison_operator,lower_value,unit_code,limit_class,source_reference)
SELECT p.inspect_organisation_id,p.establishment_id,p.id,v.id,m.id,'PAR-B','Temperatura B','gte',0,'C','internal','Procedimento interno B'
FROM public.inspect_food_safety_plans p JOIN public.inspect_food_safety_plan_versions v ON v.plan_id=p.id
JOIN public.inspect_control_measures m ON m.plan_version_id=v.id WHERE p.plan_code='ISO-B';
UPDATE public.inspect_food_safety_plan_versions SET valid_from=clock_timestamp()
WHERE plan_id=(SELECT id FROM public.inspect_food_safety_plans WHERE plan_code='ISO-B');
SELECT public.inspect_submit_haccp_version(v.id)
FROM public.inspect_food_safety_plan_versions v JOIN public.inspect_food_safety_plans p ON p.id=v.plan_id
WHERE p.plan_code='ISO-B';
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7300000-0000-4000-8000-000000000005',true);
SELECT public.inspect_approve_publish_haccp_version(v.id)
FROM public.inspect_food_safety_plan_versions v JOIN public.inspect_food_safety_plans p ON p.id=v.plan_id
WHERE p.plan_code='ISO-B';
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7300000-0000-4000-8000-000000000002',true);
INSERT INTO public.inspect_areas(inspect_organisation_id,establishment_id,code,name)
VALUES ('c7300000-0000-4000-8000-000000000001','d7300000-0000-4000-8000-000000000001','AREA-A','Área A');
INSERT INTO public.inspect_establishment_memberships(inspect_organisation_id,establishment_id,user_id,role)
VALUES ('c7300000-0000-4000-8000-000000000001','d7300000-0000-4000-8000-000000000001','a7300000-0000-4000-8000-000000000008','staff');
INSERT INTO public.inspect_cleaning_plans(inspect_organisation_id,establishment_id,plan_id,plan_version_id,area_id,code,name,method,products_description,frequency_value,frequency_unit,first_due_at,due_window_minutes)
SELECT p.inspect_organisation_id,p.establishment_id,p.id,v.id,a.id,'CLN-A','Higienização A','Método A','Produto A',1,'minute',clock_timestamp(),60
FROM public.inspect_food_safety_plans p JOIN public.inspect_food_safety_plan_versions v ON v.plan_id=p.id AND v.status='published'
JOIN public.inspect_areas a ON a.establishment_id=p.establishment_id WHERE p.plan_code='ISO-A';
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7300000-0000-4000-8000-000000000008',true);
SELECT throws_ok(
 $q$ SELECT public.inspect_generate_cleaning_tasks('d7300000-0000-4000-8000-000000000001',clock_timestamp(),clock_timestamp()+interval '1 day') $q$,
 '42501',NULL,'Colaborador activo não pode gerar tarefas de higienização'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7300000-0000-4000-8000-000000000004',true);
INSERT INTO public.inspect_areas(inspect_organisation_id,establishment_id,code,name)
VALUES ('c7300000-0000-4000-8000-000000000002','d7300000-0000-4000-8000-000000000002','AREA-B','Área B');
INSERT INTO public.inspect_cleaning_plans(inspect_organisation_id,establishment_id,plan_id,plan_version_id,area_id,code,name,method,products_description,frequency_value,frequency_unit,first_due_at,due_window_minutes)
SELECT p.inspect_organisation_id,p.establishment_id,p.id,v.id,a.id,'CLN-B','Higienização B','Método B','Produto B',1,'minute',clock_timestamp(),60
FROM public.inspect_food_safety_plans p JOIN public.inspect_food_safety_plan_versions v ON v.plan_id=p.id AND v.status='published'
JOIN public.inspect_areas a ON a.establishment_id=p.establishment_id WHERE p.plan_code='ISO-B';
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7300000-0000-4000-8000-000000000002',true);
SELECT is((SELECT count(*)::integer FROM public.inspect_cleaning_plans WHERE establishment_id='d7300000-0000-4000-8000-000000000001'),1,
 'Manager A consulta o plano da sua organização');
SELECT is((SELECT count(*)::integer FROM public.inspect_cleaning_plans WHERE establishment_id='d7300000-0000-4000-8000-000000000002'),0,
 'Manager A não consulta o plano da organização B');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7300000-0000-4000-8000-000000000004',true);
SELECT is((SELECT count(*)::integer FROM public.inspect_cleaning_plans WHERE establishment_id='d7300000-0000-4000-8000-000000000002'),1,
 'Manager B consulta o plano da sua organização');
SELECT is((SELECT count(*)::integer FROM public.inspect_cleaning_plans WHERE establishment_id='d7300000-0000-4000-8000-000000000001'),0,
 'Manager B não consulta o plano da organização A');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7300000-0000-4000-8000-000000000006',true);
SELECT is((SELECT count(*)::integer FROM public.inspect_cleaning_plans),0,
 'Workspace viewer sem função Inspect não consulta planos de higienização');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;

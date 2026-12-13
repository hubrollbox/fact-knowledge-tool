-- FKT Inspect — HACCP plan foundation, RLS and draft immutability.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a2000000-0000-4000-8000-000000000001','authenticated','authenticated','inspect-haccp-owner@example.test','{}'::jsonb,now(),now()),
 ('a2000000-0000-4000-8000-000000000002','authenticated','authenticated','inspect-haccp-admin@example.test','{}'::jsonb,now(),now()),
 ('a2000000-0000-4000-8000-000000000003','authenticated','authenticated','inspect-haccp-manager@example.test','{}'::jsonb,now(),now()),
 ('a2000000-0000-4000-8000-000000000004','authenticated','authenticated','inspect-haccp-responsible@example.test','{}'::jsonb,now(),now()),
 ('a2000000-0000-4000-8000-000000000005','authenticated','authenticated','inspect-haccp-staff@example.test','{}'::jsonb,now(),now()),
 ('a2000000-0000-4000-8000-000000000006','authenticated','authenticated','inspect-haccp-outsider@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('b2000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001','inspect','Inspect HACCP plan test');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active)
VALUES ('b2000000-0000-4000-8000-000000000001','inspect',true);

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES
 ('b2000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000002','editor'),
 ('b2000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000003','viewer'),
 ('b2000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000004','viewer'),
 ('b2000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000005','viewer');

SELECT set_config('request.jwt.claim.sub','a2000000-0000-4000-8000-000000000001',true);
INSERT INTO public.inspect_organisations (workspace_id,organisation_type,display_name)
VALUES ('b2000000-0000-4000-8000-000000000001','operator','Organização HACCP teste');
INSERT INTO public.inspect_establishments (inspect_organisation_id,display_name)
SELECT id,'Restaurante HACCP teste' FROM public.inspect_organisations
WHERE workspace_id='b2000000-0000-4000-8000-000000000001';

SELECT plan(64);

SELECT ok(to_regclass('public.inspect_food_safety_plans') IS NOT NULL,'Tabela de planos existe');
SELECT ok(to_regclass('public.inspect_food_safety_plan_versions') IS NOT NULL,'Tabela de versões existe');
SELECT ok(to_regclass('public.inspect_haccp_version_events') IS NOT NULL,'Tabela de eventos de revisão HACCP existe');
SELECT ok(to_regclass('public.inspect_processes') IS NOT NULL,'Tabela de processos existe');
SELECT ok(to_regclass('public.inspect_process_steps') IS NOT NULL,'Tabela de etapas existe');
SELECT ok(to_regclass('public.inspect_hazards') IS NOT NULL,'Tabela de perigos existe');
SELECT ok(to_regclass('public.inspect_control_measures') IS NOT NULL,'Tabela de medidas de controlo existe');
SELECT ok(to_regclass('public.inspect_control_parameters') IS NOT NULL,'Tabela de parâmetros existe');
SELECT ok(
 (SELECT bool_and(relrowsecurity) FROM pg_class WHERE oid IN (
  'public.inspect_food_safety_plans'::regclass,'public.inspect_food_safety_plan_versions'::regclass,
  'public.inspect_processes'::regclass,'public.inspect_process_steps'::regclass,
  'public.inspect_hazards'::regclass,'public.inspect_control_measures'::regclass,
  'public.inspect_control_parameters'::regclass
 )),
 'RLS activa em todas as tabelas do plano'
);
SELECT ok(
 NOT has_table_privilege('anon','public.inspect_food_safety_plans','SELECT')
 AND NOT has_table_privilege('anon','public.inspect_control_parameters','SELECT'),
 'anon não tem acesso ao plano HACCP'
);
SELECT ok(
 NOT has_table_privilege('authenticated','public.inspect_haccp_version_events','INSERT')
 AND NOT has_table_privilege('authenticated','public.inspect_haccp_version_events','UPDATE'),
 'O histórico HACCP não admite escrita directa pelo cliente'
);
SELECT ok(
 NOT has_table_privilege('authenticated','public.inspect_food_safety_plans','DELETE')
 AND NOT has_table_privilege('authenticated','public.inspect_control_parameters','DELETE'),
 'authenticated não tem DELETE directo'
);
SELECT ok(
 EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='inspect_food_safety_plan_versions_one_published'),
 'Existe índice único parcial para uma versão publicada por plano'
);
SELECT ok(
 EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_control_parameters'::regclass AND conname='inspect_control_parameters_operator_shape_check'),
 'Os parâmetros validam a forma do operador e dos valores'
);
SELECT ok(
 NOT has_column_privilege('authenticated','public.inspect_food_safety_plan_versions','status','UPDATE')
 AND NOT has_column_privilege('authenticated','public.inspect_food_safety_plan_versions','approved_by','UPDATE'),
 'O cliente não pode promover nem aprovar directamente uma versão'
);

SELECT ok(
 (SELECT prosecdef AND proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid='private.inspect_can_read_food_safety_plan(uuid,uuid)'::regprocedure)
 AND (SELECT prosecdef AND proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid='private.inspect_can_edit_food_safety_plan(uuid,uuid)'::regprocedure),
 'Os helpers SECURITY DEFINER usam search_path vazio'
);

-- Core Owner bootstraps the manager; manager assigns HACCP responsible and staff.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a2000000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $q$ INSERT INTO public.inspect_establishment_memberships (inspect_organisation_id,establishment_id,user_id,role)
    SELECT io.id,e.id,'a2000000-0000-4000-8000-000000000003','manager'
    FROM public.inspect_organisations io JOIN public.inspect_establishments e ON e.inspect_organisation_id=io.id
    WHERE io.workspace_id='b2000000-0000-4000-8000-000000000001' $q$,
 'Owner atribui gerente'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a2000000-0000-4000-8000-000000000003',true);
SELECT lives_ok(
 $q$ INSERT INTO public.inspect_establishment_memberships (inspect_organisation_id,establishment_id,user_id,role)
    SELECT io.id,e.id,'a2000000-0000-4000-8000-000000000004','haccp_responsible'
    FROM public.inspect_organisations io JOIN public.inspect_establishments e ON e.inspect_organisation_id=io.id
    WHERE io.workspace_id='b2000000-0000-4000-8000-000000000001' $q$,
 'Gerente atribui responsável HACCP'
);
SELECT lives_ok(
 $q$ INSERT INTO public.inspect_establishment_memberships (inspect_organisation_id,establishment_id,user_id,role)
    SELECT io.id,e.id,'a2000000-0000-4000-8000-000000000005','staff'
    FROM public.inspect_organisations io JOIN public.inspect_establishments e ON e.inspect_organisation_id=io.id
    WHERE io.workspace_id='b2000000-0000-4000-8000-000000000001' $q$,
 'Gerente atribui colaborador'
);

SELECT lives_ok(
 $q$ SELECT public.inspect_create_haccp_plan(io.id,e.id,'HACCP-01','Plano HACCP',
       'Preparação e conservação de alimentos no estabelecimento')
    FROM public.inspect_organisations io JOIN public.inspect_establishments e ON e.inspect_organisation_id=io.id
    WHERE io.workspace_id='b2000000-0000-4000-8000-000000000001' $q$,
 'Gerente cria plano e primeira versão na mesma transacção'
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_food_safety_plan_versions v
  JOIN public.inspect_food_safety_plans p ON p.id=v.plan_id WHERE p.plan_code='HACCP-01'),
 1, 'A criação atómica produz exactamente uma versão inicial'
);
SELECT lives_ok(
 $q$ INSERT INTO public.inspect_processes (inspect_organisation_id,establishment_id,plan_id,plan_version_id,code,name)
    SELECT p.inspect_organisation_id,p.establishment_id,p.id,v.id,'RECEPCAO','Recepção de matérias-primas'
    FROM public.inspect_food_safety_plans p JOIN public.inspect_food_safety_plan_versions v ON v.plan_id=p.id
    WHERE p.plan_code='HACCP-01' $q$,
 'Gerente cria processo na versão em rascunho'
);
SELECT lives_ok(
 $q$ INSERT INTO public.inspect_process_steps (inspect_organisation_id,establishment_id,plan_id,plan_version_id,process_id,step_code,name)
    SELECT p.inspect_organisation_id,p.establishment_id,p.id,v.id,pr.id,'RECEPCAO-01','Receber produto'
    FROM public.inspect_food_safety_plans p
    JOIN public.inspect_food_safety_plan_versions v ON v.plan_id=p.id
    JOIN public.inspect_processes pr ON pr.plan_version_id=v.id AND pr.code='RECEPCAO'
    WHERE p.plan_code='HACCP-01' $q$,
 'Gerente cria etapa do processo'
);
SELECT lives_ok(
 $q$ INSERT INTO public.inspect_hazards (inspect_organisation_id,establishment_id,plan_id,plan_version_id,process_step_id,hazard_category,description,severity_basis,likelihood_basis,risk_assessment,significance_decision,decision_justification)
    SELECT p.inspect_organisation_id,p.establishment_id,p.id,v.id,st.id,'biological','Perigo biológico identificado no processo','Impacto potencial avaliado','Probabilidade avaliada','Avaliação documentada','significant',NULL
    FROM public.inspect_food_safety_plans p
    JOIN public.inspect_food_safety_plan_versions v ON v.plan_id=p.id
    JOIN public.inspect_process_steps st ON st.plan_version_id=v.id
    WHERE p.plan_code='HACCP-01' $q$,
 'Gerente regista perigo'
);
SELECT lives_ok(
 $q$ INSERT INTO public.inspect_control_measures (inspect_organisation_id,establishment_id,plan_id,plan_version_id,hazard_id,measure_type,description,responsible_role,verification_method)
    SELECT p.inspect_organisation_id,p.establishment_id,p.id,v.id,h.id,'operational_prerequisite','Procedimento definido pelo estabelecimento','Responsável operacional','Verificação documentada'
    FROM public.inspect_food_safety_plans p
    JOIN public.inspect_food_safety_plan_versions v ON v.plan_id=p.id
    JOIN public.inspect_hazards h ON h.plan_version_id=v.id
    WHERE p.plan_code='HACCP-01' $q$,
 'Gerente define medida de controlo'
);
SELECT lives_ok(
 $q$ INSERT INTO public.inspect_control_parameters (inspect_organisation_id,establishment_id,plan_id,plan_version_id,control_measure_id,parameter_code,parameter_name,comparison_operator,lower_value,unit_code,limit_class,source_reference)
    SELECT p.inspect_organisation_id,p.establishment_id,p.id,v.id,m.id,'PARAM-01','Parâmetro validado','gte',0,'C','validated_plan','Procedimento validado pelo estabelecimento'
    FROM public.inspect_food_safety_plans p
    JOIN public.inspect_food_safety_plan_versions v ON v.plan_id=p.id
    JOIN public.inspect_control_measures m ON m.plan_version_id=v.id
    WHERE p.plan_code='HACCP-01' $q$,
 'Gerente define parâmetro com unidade e classificação de origem'
);
SELECT lives_ok(
 $q$ UPDATE public.inspect_food_safety_plan_versions SET valid_from = clock_timestamp() WHERE version_number = 1 $q$,
 'Gerente define início de vigência antes da revisão'
);
RESET ROLE;
SELECT throws_ok(
 $q$ UPDATE public.inspect_food_safety_plan_versions SET status='published' WHERE version_number=1 $q$,
 '23514', NULL, 'O trigger impede a publicação directa sem fluxo transaccional'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a2000000-0000-4000-8000-000000000004',true);
SELECT is((SELECT count(*)::integer FROM public.inspect_food_safety_plans),1,
 'Responsável HACCP pode consultar o plano');
SELECT lives_ok(
 $q$ INSERT INTO public.inspect_processes (inspect_organisation_id,establishment_id,plan_id,plan_version_id,code,name)
    SELECT p.inspect_organisation_id,p.establishment_id,p.id,v.id,'ARMAZENAMENTO','Armazenamento'
    FROM public.inspect_food_safety_plans p JOIN public.inspect_food_safety_plan_versions v ON v.plan_id=p.id
    WHERE p.plan_code='HACCP-01' $q$,
 'Responsável HACCP pode editar o conteúdo do plano'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a2000000-0000-4000-8000-000000000005',true);
SELECT is((SELECT count(*)::integer FROM public.inspect_food_safety_plans),1,
 'Colaborador pode consultar o plano');
SELECT throws_ok(
 $q$ INSERT INTO public.inspect_processes (inspect_organisation_id,establishment_id,plan_id,plan_version_id,code,name)
    SELECT p.inspect_organisation_id,p.establishment_id,p.id,v.id,'PROIBIDO','Não autorizado'
    FROM public.inspect_food_safety_plans p JOIN public.inspect_food_safety_plan_versions v ON v.plan_id=p.id
    WHERE p.plan_code='HACCP-01' $q$,
 '42501', NULL, 'Colaborador não pode alterar o plano HACCP'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a2000000-0000-4000-8000-000000000006',true);
SELECT is((SELECT count(*)::integer FROM public.inspect_food_safety_plans),0,
 'Utilizador externo ao estabelecimento não vê o plano');
RESET ROLE;

SELECT throws_ok(
 $q$ INSERT INTO public.inspect_process_steps
      (inspect_organisation_id,establishment_id,plan_id,plan_version_id,process_id,step_code,name)
    SELECT p.inspect_organisation_id,p.establishment_id,gen_random_uuid(),v.id,pr.id,'CROSS-PLAN-UNIQUE','Relação inválida'
    FROM public.inspect_processes pr
    JOIN public.inspect_food_safety_plan_versions v ON v.id=pr.plan_version_id
    JOIN public.inspect_food_safety_plans p ON p.id=pr.plan_id
    WHERE p.plan_code='HACCP-01' AND pr.code='RECEPCAO' $q$,
 '23503', NULL,
 'A FK composta impede associar conteúdo a outro plano da mesma versão'
);


SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a2000000-0000-4000-8000-000000000003',true);
SELECT lives_ok(
 $q$ SELECT public.inspect_submit_haccp_version(v.id)
    FROM public.inspect_food_safety_plan_versions v
    JOIN public.inspect_food_safety_plans p ON p.id=v.plan_id
    WHERE p.plan_code='HACCP-01' $q$,
 'Gerente submete a versão completa para revisão'
);
SELECT throws_ok(
 $q$ SELECT public.inspect_approve_publish_haccp_version(v.id)
    FROM public.inspect_food_safety_plan_versions v
    JOIN public.inspect_food_safety_plans p ON p.id=v.plan_id
    WHERE p.plan_code='HACCP-01' $q$,
 '42501', NULL, 'O autor da versão não pode aprovar a sua própria submissão'
);
SELECT is(
 (SELECT status FROM public.inspect_food_safety_plan_versions WHERE version_number=1),
 'in_review', 'A tentativa de auto-aprovação não altera o estado'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a2000000-0000-4000-8000-000000000004',true);
SELECT lives_ok(
 $q$ SELECT public.inspect_approve_publish_haccp_version(v.id)
    FROM public.inspect_food_safety_plan_versions v
    JOIN public.inspect_food_safety_plans p ON p.id=v.plan_id
    WHERE p.plan_code='HACCP-01' $q$,
 'Responsável HACCP distinto do autor aprova e publica transaccionalmente'
);
SELECT is(
 (SELECT status FROM public.inspect_food_safety_plan_versions WHERE version_number=1),
 'published', 'A versão termina publicada'
);
SELECT ok(
 (SELECT approved_by = 'a2000000-0000-4000-8000-000000000004'::uuid
         AND approved_at IS NOT NULL AND submitted_at IS NOT NULL
         AND snapshot <> '{}'::jsonb
         AND content_hash IS NOT NULL
         AND length(content_hash) = 64
         AND content_hash !~ '[^0-9a-f]'
  FROM public.inspect_food_safety_plan_versions WHERE version_number=1),
 $label$A aprovacao guarda actor, datas, snapshot e hash SHA-256$label$
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_haccp_version_events WHERE plan_version_id =
   (SELECT id FROM public.inspect_food_safety_plan_versions WHERE version_number=1)),
 3, 'O histórico regista submissão, aprovação e publicação'
);
RESET ROLE;
SELECT throws_ok(
 $q$ UPDATE public.inspect_processes SET name='Alteração indevida' WHERE code='RECEPCAO' $q$,
 '23514', NULL, 'O conteúdo de uma versão publicada é imutável'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a2000000-0000-4000-8000-000000000003',true);
SELECT lives_ok(
 $q$ SELECT public.inspect_create_haccp_version(
      (SELECT id FROM public.inspect_food_safety_plans WHERE plan_code='HACCP-01'),
      'Revisão anual'
    ) $q$,
 'Gerente cria nova versão a partir da versão publicada'
);
SELECT is(
 (SELECT status FROM public.inspect_food_safety_plan_versions WHERE version_number=2),
 'draft', 'A nova versão fica em rascunho'
);
SELECT ok(
 (SELECT
   (SELECT count(*) FROM public.inspect_processes WHERE plan_version_id=v2.id) =
   (SELECT count(*) FROM public.inspect_processes WHERE plan_version_id=v1.id)
   AND (SELECT count(*) FROM public.inspect_process_steps WHERE plan_version_id=v2.id) =
   (SELECT count(*) FROM public.inspect_process_steps WHERE plan_version_id=v1.id)
   AND (SELECT count(*) FROM public.inspect_hazards WHERE plan_version_id=v2.id) =
   (SELECT count(*) FROM public.inspect_hazards WHERE plan_version_id=v1.id)
   AND (SELECT count(*) FROM public.inspect_control_measures WHERE plan_version_id=v2.id) =
   (SELECT count(*) FROM public.inspect_control_measures WHERE plan_version_id=v1.id)
   AND (SELECT count(*) FROM public.inspect_control_parameters WHERE plan_version_id=v2.id) =
   (SELECT count(*) FROM public.inspect_control_parameters WHERE plan_version_id=v1.id)
  FROM public.inspect_food_safety_plan_versions v1
  CROSS JOIN public.inspect_food_safety_plan_versions v2
  WHERE v1.version_number=1 AND v2.version_number=2),
 'A nova versão clona processos, etapas, perigos, medidas e parâmetros'
);
SELECT lives_ok(
 $q$ UPDATE public.inspect_food_safety_plan_versions SET valid_from = clock_timestamp() WHERE version_number = 2 $q$,
 'Gerente define a vigência da segunda versão'
);
SELECT lives_ok(
 $q$ SELECT public.inspect_submit_haccp_version(id)
    FROM public.inspect_food_safety_plan_versions WHERE version_number=2 $q$,
 'Gerente submete a segunda versão para revisão'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a2000000-0000-4000-8000-000000000004',true);
SELECT lives_ok(
 $q$ SELECT public.inspect_approve_publish_haccp_version(id)
    FROM public.inspect_food_safety_plan_versions WHERE version_number=2 $q$,
 'Responsável HACCP aprova e publica a segunda versão'
);
SELECT is(
 (SELECT status FROM public.inspect_food_safety_plan_versions WHERE version_number=1),
 'superseded', 'A versão publicada anterior passa a substituída'
);
SELECT is(
 (SELECT status FROM public.inspect_food_safety_plan_versions WHERE version_number=2),
 'published', 'A segunda versão fica publicada'
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_haccp_version_events
  WHERE plan_version_id=(SELECT id FROM public.inspect_food_safety_plan_versions WHERE version_number=1)),
 4, 'O histórico anterior regista também a substituição'
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_haccp_version_events
  WHERE plan_version_id=(SELECT id FROM public.inspect_food_safety_plan_versions WHERE version_number=2)),
 3, 'A nova versão mantém o seu próprio histórico de revisão'
);
RESET ROLE;


-- Lifecycle states preserve read-only historical access for management but
-- block creation, review and publication of HACCP versions.
UPDATE public.inspect_organisations SET status='suspended'
WHERE workspace_id='b2000000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a2000000-0000-4000-8000-000000000003',true);
SELECT ok((SELECT count(*) FROM public.inspect_food_safety_plans)>0,
 'Gerente consulta planos HACCP históricos com organização suspensa');
SELECT ok((SELECT count(*) FROM public.inspect_food_safety_plan_versions)>0,
 'Gerente consulta versões HACCP históricas com organização suspensa');
SELECT throws_ok(
 $q$ SELECT public.inspect_create_haccp_version((SELECT id FROM public.inspect_food_safety_plans LIMIT 1),'não deve criar') $q$,
 '42501',NULL,'Organização suspensa bloqueia criação de versão HACCP');
SELECT throws_ok(
 $q$ SELECT public.inspect_approve_publish_haccp_version((SELECT id FROM public.inspect_food_safety_plan_versions WHERE version_number=2 LIMIT 1)) $q$,
 '42501',NULL,'Organização suspensa bloqueia aprovação/publicação HACCP');
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a2000000-0000-4000-8000-000000000004',true);
SELECT ok((SELECT count(*) FROM public.inspect_food_safety_plans)>0,
 'Responsável HACCP consulta planos históricos com organização suspensa');
SELECT ok((SELECT count(*) FROM public.inspect_food_safety_plan_versions)>0,
 'Responsável HACCP consulta versões históricas com organização suspensa');
RESET ROLE;

UPDATE public.inspect_organisations SET status='active'
WHERE workspace_id='b2000000-0000-4000-8000-000000000001';
UPDATE public.inspect_establishments SET status='inactive'
WHERE inspect_organisation_id=(SELECT id FROM public.inspect_organisations WHERE workspace_id='b2000000-0000-4000-8000-000000000001');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a2000000-0000-4000-8000-000000000003',true);
SELECT ok((SELECT count(*) FROM public.inspect_food_safety_plans)>0,
 'Gerente consulta planos HACCP históricos com estabelecimento inactivo');
SELECT ok((SELECT count(*) FROM public.inspect_food_safety_plan_versions)>0,
 'Gerente consulta versões HACCP históricas com estabelecimento inactivo');
SELECT throws_ok(
 $q$ SELECT public.inspect_create_haccp_version((SELECT id FROM public.inspect_food_safety_plans LIMIT 1),'não deve criar') $q$,
 '42501',NULL,'Estabelecimento inactivo bloqueia criação de versão HACCP');
SELECT throws_ok(
 $q$ SELECT public.inspect_approve_publish_haccp_version((SELECT id FROM public.inspect_food_safety_plan_versions WHERE version_number=2 LIMIT 1)) $q$,
 '42501',NULL,'Estabelecimento inactivo bloqueia aprovação/publicação HACCP');
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a2000000-0000-4000-8000-000000000004',true);
SELECT ok((SELECT count(*) FROM public.inspect_food_safety_plans)>0,
 'Responsável HACCP consulta planos históricos com estabelecimento inactivo');
SELECT ok((SELECT count(*) FROM public.inspect_food_safety_plan_versions)>0,
 'Responsável HACCP consulta versões históricas com estabelecimento inactivo');
RESET ROLE;
UPDATE public.inspect_establishments SET status='active'
WHERE inspect_organisation_id=(SELECT id FROM public.inspect_organisations WHERE workspace_id='b2000000-0000-4000-8000-000000000001');

SELECT * FROM finish();
ROLLBACK;

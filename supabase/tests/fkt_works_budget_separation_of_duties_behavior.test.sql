-- Behavioural regression tests for Works budget separation of duties.
-- Fixtures are isolated in this transaction and rolled back.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,created_at,updated_at) VALUES
 ('a7180000-0000-4000-8000-000000000001','authenticated','authenticated','works-budget-owner@example.test',now(),now()),
 ('a7180000-0000-4000-8000-000000000002','authenticated','authenticated','works-budget-author@example.test',now(),now()),
 ('a7180000-0000-4000-8000-000000000003','authenticated','authenticated','works-budget-submitter@example.test',now(),now()),
 ('a7180000-0000-4000-8000-000000000004','authenticated','authenticated','works-budget-approver@example.test',now(),now()),
 ('a7180000-0000-4000-8000-000000000005','authenticated','authenticated','works-budget-editor@example.test',now(),now()),
 ('a7180000-0000-4000-8000-000000000006','authenticated','authenticated','works-budget-member@example.test',now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('b7180000-0000-4000-8000-000000000001','a7180000-0000-4000-8000-000000000001','obras','Works budget separation test');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES ('b7180000-0000-4000-8000-000000000001','obras',true,'a7180000-0000-4000-8000-000000000001');

INSERT INTO public.workspace_members (workspace_id,user_id,role) VALUES
 ('b7180000-0000-4000-8000-000000000001','a7180000-0000-4000-8000-000000000002','editor'),
 ('b7180000-0000-4000-8000-000000000001','a7180000-0000-4000-8000-000000000003','editor'),
 ('b7180000-0000-4000-8000-000000000001','a7180000-0000-4000-8000-000000000004','editor'),
 ('b7180000-0000-4000-8000-000000000001','a7180000-0000-4000-8000-000000000005','editor'),
 ('b7180000-0000-4000-8000-000000000001','a7180000-0000-4000-8000-000000000006','editor');

INSERT INTO public.obras (id,workspace_id,nome)
VALUES ('c7180000-0000-4000-8000-000000000001','b7180000-0000-4000-8000-000000000001','Obra separação de funções');

INSERT INTO public.obras_taxas_iva (id,pais,regiao,codigo,designacao,taxa,vigente_desde,activa)
VALUES ('f7180000-0000-4000-8000-000000000001','PT','Continente','TEST-WORKS-23','IVA teste 23%',23,current_date - 1,true);

-- The author is deliberately distinct from the initial approver and submitter.
INSERT INTO public.obras_orcamentos (id,workspace_id,obra_id,titulo,created_by)
VALUES ('d7180000-0000-4000-8000-000000000001','b7180000-0000-4000-8000-000000000001','c7180000-0000-4000-8000-000000000001','Orçamento de teste','a7180000-0000-4000-8000-000000000002');

INSERT INTO public.obras_orcamento_versoes
 (id,orcamento_id,workspace_id,obra_id,numero_versao,estado,modo_preco,taxa_iva_predefinida_id,titulo,created_by)
VALUES
 ('e7180000-0000-4000-8000-000000000001','d7180000-0000-4000-8000-000000000001','b7180000-0000-4000-8000-000000000001','c7180000-0000-4000-8000-000000000001',1,'rascunho','sem_iva','f7180000-0000-4000-8000-000000000001','Orçamento de teste','a7180000-0000-4000-8000-000000000002');

UPDATE public.obras_orcamentos
SET current_version_id='e7180000-0000-4000-8000-000000000001'
WHERE id='d7180000-0000-4000-8000-000000000001';

INSERT INTO public.obras_orcamento_linhas
 (id,orcamento_versao_id,workspace_id,obra_id,ordem,descricao,tipo_linha,quantidade,unidade,preco_unitario,taxa_iva_id,created_by)
VALUES
 ('f7180000-0000-4000-8000-000000000002','e7180000-0000-4000-8000-000000000001','b7180000-0000-4000-8000-000000000001','c7180000-0000-4000-8000-000000000001',0,'Trabalho de teste','quantidade',1,'un',100,'f7180000-0000-4000-8000-000000000001','a7180000-0000-4000-8000-000000000002');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7180000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a7180000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT plan(9);

SELECT lives_ok(
 $$ SELECT public.works_assign_budget_approver('b7180000-0000-4000-8000-000000000001','c7180000-0000-4000-8000-000000000001','a7180000-0000-4000-8000-000000000004') $$,
 'Owner designates an independent approver'
);

SELECT set_config('request.jwt.claim.sub','a7180000-0000-4000-8000-000000000004',true);
SELECT set_config('request.jwt.claims','{"sub":"a7180000-0000-4000-8000-000000000004","role":"authenticated"}',true);
SELECT throws_ok(
 $$ SELECT public.works_submit_budget('b7180000-0000-4000-8000-000000000001','c7180000-0000-4000-8000-000000000001','d7180000-0000-4000-8000-000000000001') $$,
 '42501','O aprovador não pode submeter, criar ou editar esta versão',
 'The designated approver cannot submit the budget'
);
SELECT throws_ok(
 $$ SELECT public.works_save_budget_version(
  'b7180000-0000-4000-8000-000000000001','c7180000-0000-4000-8000-000000000001','d7180000-0000-4000-8000-000000000001',
  'Alteração pelo aprovador',NULL,'sem_iva','f7180000-0000-4000-8000-000000000001',
  '[{"descricao":"Trabalho de teste","tipo_linha":"quantidade","quantidade":1,"unidade":"un","preco_unitario":110,"taxa_iva_id":"f7180000-0000-4000-8000-000000000001","modo_preco":"sem_iva","custos":[]}]'::jsonb
 ) $$,
 '42501','O aprovador designado não pode editar o orçamento; deve limitar-se à decisão',
 'The designated approver cannot edit the budget'
);

SELECT set_config('request.jwt.claim.sub','a7180000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"a7180000-0000-4000-8000-000000000003","role":"authenticated"}',true);
SELECT lives_ok(
 $$ SELECT public.works_submit_budget('b7180000-0000-4000-8000-000000000001','c7180000-0000-4000-8000-000000000001','d7180000-0000-4000-8000-000000000001') $$,
 'A separate workspace editor can submit the budget for approval'
);

SELECT set_config('request.jwt.claim.sub','a7180000-0000-4000-8000-000000000006',true);
SELECT set_config('request.jwt.claims','{"sub":"a7180000-0000-4000-8000-000000000006","role":"authenticated"}',true);
SELECT throws_ok(
 $$ SELECT public.works_decide_budget('b7180000-0000-4000-8000-000000000001','c7180000-0000-4000-8000-000000000001','d7180000-0000-4000-8000-000000000001','aprovado',NULL) $$,
 '42501','Apenas o aprovador designado pode decidir este orçamento',
 'A workspace member who is not the designated approver cannot decide'
);

-- Change the pending approval's designated actor to exercise each independent
-- exclusion at decision time. Pending approvals have no decided_by FK yet.
SELECT set_config('request.jwt.claim.sub','a7180000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a7180000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT public.works_assign_budget_approver('b7180000-0000-4000-8000-000000000001','c7180000-0000-4000-8000-000000000001','a7180000-0000-4000-8000-000000000002');

SELECT set_config('request.jwt.claim.sub','a7180000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a7180000-0000-4000-8000-000000000002","role":"authenticated"}',true);
SELECT throws_ok(
 $$ SELECT public.works_decide_budget('b7180000-0000-4000-8000-000000000001','c7180000-0000-4000-8000-000000000001','d7180000-0000-4000-8000-000000000001','aprovado',NULL) $$,
 '42501','O autor, editor ou responsável pela submissão não pode aprovar esta versão',
 'The budget author cannot approve their own budget'
);

SELECT set_config('request.jwt.claim.sub','a7180000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a7180000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT public.works_assign_budget_approver('b7180000-0000-4000-8000-000000000001','c7180000-0000-4000-8000-000000000001','a7180000-0000-4000-8000-000000000003');

SELECT set_config('request.jwt.claim.sub','a7180000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"a7180000-0000-4000-8000-000000000003","role":"authenticated"}',true);
SELECT throws_ok(
 $$ SELECT public.works_decide_budget('b7180000-0000-4000-8000-000000000001','c7180000-0000-4000-8000-000000000001','d7180000-0000-4000-8000-000000000001','aprovado',NULL) $$,
 '42501','O autor, editor ou responsável pela submissão não pode aprovar esta versão',
 'The submitter cannot approve the same submission'
);

RESET ROLE;
INSERT INTO public.obras_orcamento_eventos
 (orcamento_id,versao_id,workspace_id,obra_id,tipo_evento,actor_id,resumo)
VALUES
 ('d7180000-0000-4000-8000-000000000001','e7180000-0000-4000-8000-000000000001','b7180000-0000-4000-8000-000000000001','c7180000-0000-4000-8000-000000000001','alteracao_material','a7180000-0000-4000-8000-000000000005','Fixture: editor of current version');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7180000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a7180000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT public.works_assign_budget_approver('b7180000-0000-4000-8000-000000000001','c7180000-0000-4000-8000-000000000001','a7180000-0000-4000-8000-000000000005');

SELECT set_config('request.jwt.claim.sub','a7180000-0000-4000-8000-000000000005',true);
SELECT set_config('request.jwt.claims','{"sub":"a7180000-0000-4000-8000-000000000005","role":"authenticated"}',true);
SELECT throws_ok(
 $$ SELECT public.works_decide_budget('b7180000-0000-4000-8000-000000000001','c7180000-0000-4000-8000-000000000001','d7180000-0000-4000-8000-000000000001','aprovado',NULL) $$,
 '42501','O autor, editor ou responsável pela submissão não pode aprovar esta versão',
 'An editor of the current version cannot approve it'
);

SELECT set_config('request.jwt.claim.sub','a7180000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a7180000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT public.works_assign_budget_approver('b7180000-0000-4000-8000-000000000001','c7180000-0000-4000-8000-000000000001','a7180000-0000-4000-8000-000000000004');

SELECT set_config('request.jwt.claim.sub','a7180000-0000-4000-8000-000000000004',true);
SELECT set_config('request.jwt.claims','{"sub":"a7180000-0000-4000-8000-000000000004","role":"authenticated"}',true);
SELECT lives_ok(
 $$ SELECT public.works_decide_budget('b7180000-0000-4000-8000-000000000001','c7180000-0000-4000-8000-000000000001','d7180000-0000-4000-8000-000000000001','aprovado','Aprovado em teste') $$,
 'The independent designated approver can approve the submitted version'
);

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;

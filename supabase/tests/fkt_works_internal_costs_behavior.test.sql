-- FKT Works internal costs: behavioural RLS and versioning tests.
-- Isolated fixtures; all changes are rolled back.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,created_at,updated_at)
VALUES
 ('a2390000-0000-4000-8000-000000000001','authenticated','authenticated','works-cost-owner@example.test',now(),now()),
 ('a2390000-0000-4000-8000-000000000002','authenticated','authenticated','works-cost-contractor@example.test',now(),now()),
 ('a2390000-0000-4000-8000-000000000003','authenticated','authenticated','works-cost-fiscal@example.test',now(),now()),
 ('a2390000-0000-4000-8000-000000000004','authenticated','authenticated','works-cost-editor@example.test',now(),now()),
 ('a2390000-0000-4000-8000-000000000005','authenticated','authenticated','works-cost-outsider@example.test',now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES
 ('b2390000-0000-4000-8000-000000000001','a2390000-0000-4000-8000-000000000001','obras','Works internal costs test'),
 ('b2390000-0000-4000-8000-000000000002','a2390000-0000-4000-8000-000000000005','obras','Works internal costs other tenant');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES ('b2390000-0000-4000-8000-000000000001','obras',true,'a2390000-0000-4000-8000-000000000001');

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES
 ('b2390000-0000-4000-8000-000000000001','a2390000-0000-4000-8000-000000000002','editor'),
 ('b2390000-0000-4000-8000-000000000001','a2390000-0000-4000-8000-000000000003','editor'),
 ('b2390000-0000-4000-8000-000000000001','a2390000-0000-4000-8000-000000000004','editor');

INSERT INTO public.obras (id,workspace_id,nome)
VALUES
 ('c2390000-0000-4000-8000-000000000001','b2390000-0000-4000-8000-000000000001','Obra custos'),
 ('c2390000-0000-4000-8000-000000000002','b2390000-0000-4000-8000-000000000002','Obra externa');

INSERT INTO public.obras_perfis_profissionais
 (workspace_id,obra_id,user_id,perfil,assigned_by)
VALUES
 ('b2390000-0000-4000-8000-000000000001','c2390000-0000-4000-8000-000000000001','a2390000-0000-4000-8000-000000000002','empreiteiro','a2390000-0000-4000-8000-000000000001'),
 ('b2390000-0000-4000-8000-000000000001','c2390000-0000-4000-8000-000000000001','a2390000-0000-4000-8000-000000000003','fiscal','a2390000-0000-4000-8000-000000000001');

INSERT INTO public.obras_taxas_iva
 (id,pais,regiao,codigo,designacao,taxa,vigente_desde,activa)
VALUES
 ('f2390000-0000-4000-8000-000000000001','PT','Continente','TEST-IVA23','IVA teste 23%',23,current_date - 1,true);

INSERT INTO public.obras_orcamentos
 (id,workspace_id,obra_id,titulo,created_by)
VALUES
 ('d2390000-0000-4000-8000-000000000001','b2390000-0000-4000-8000-000000000001','c2390000-0000-4000-8000-000000000001','Orçamento teste','a2390000-0000-4000-8000-000000000001');

INSERT INTO public.obras_orcamento_versoes
 (id,orcamento_id,workspace_id,obra_id,numero_versao,estado,modo_preco,taxa_iva_predefinida_id,titulo,created_by)
VALUES
 ('e2390000-0000-4000-8000-000000000001','d2390000-0000-4000-8000-000000000001','b2390000-0000-4000-8000-000000000001','c2390000-0000-4000-8000-000000000001',1,'rascunho','sem_iva','f2390000-0000-4000-8000-000000000001','Orçamento teste','a2390000-0000-4000-8000-000000000001');

UPDATE public.obras_orcamentos
SET current_version_id='e2390000-0000-4000-8000-000000000001'
WHERE id='d2390000-0000-4000-8000-000000000001';

INSERT INTO public.obras_orcamento_linhas
 (id,orcamento_versao_id,workspace_id,obra_id,ordem,descricao,tipo_linha,quantidade,unidade,preco_unitario,taxa_iva_id,created_by)
VALUES
 ('f2390000-0000-4000-8000-000000000002','e2390000-0000-4000-8000-000000000001','b2390000-0000-4000-8000-000000000001','c2390000-0000-4000-8000-000000000001',0,'Trabalho teste','quantidade',1,'un',100,'f2390000-0000-4000-8000-000000000001','a2390000-0000-4000-8000-000000000001');

INSERT INTO public.obras_orcamento_custos
 (id,linha_id,workspace_id,obra_id,categoria,descricao,quantidade,unidade,custo_unitario,custo_total,created_by)
VALUES
 ('f2390000-0000-4000-8000-000000000003','f2390000-0000-4000-8000-000000000002','b2390000-0000-4000-8000-000000000001','c2390000-0000-4000-8000-000000000001','materiais','Material privado',2,'un',10,20,'a2390000-0000-4000-8000-000000000002');

SELECT plan(8);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a2390000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a2390000-0000-4000-8000-000000000002","role":"authenticated"}',true);
SELECT is((SELECT count(*)::integer FROM public.obras_orcamento_custos),1,
 'The designated contractor can read internal costs in its work');

SELECT set_config('request.jwt.claim.sub','a2390000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"a2390000-0000-4000-8000-000000000003","role":"authenticated"}',true);
SELECT is((SELECT count(*)::integer FROM public.obras_orcamento_custos),0,
 'The fiscal cannot read internal cost decomposition');

SELECT set_config('request.jwt.claim.sub','a2390000-0000-4000-8000-000000000004',true);
SELECT set_config('request.jwt.claims','{"sub":"a2390000-0000-4000-8000-000000000004","role":"authenticated"}',true);
SELECT is((SELECT count(*)::integer FROM public.obras_orcamento_custos),0,
 'A workspace editor without a professional profile cannot read internal costs');

SELECT set_config('request.jwt.claim.sub','a2390000-0000-4000-8000-000000000005',true);
SELECT set_config('request.jwt.claims','{"sub":"a2390000-0000-4000-8000-000000000005","role":"authenticated"}',true);
SELECT is((SELECT count(*)::integer FROM public.obras_orcamento_custos),0,
 'A user from another workspace cannot read internal costs');

SELECT set_config('request.jwt.claim.sub','a2390000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"a2390000-0000-4000-8000-000000000003","role":"authenticated"}',true);
SELECT throws_ok(
  $q$ SELECT public.works_save_budget_version(
    'b2390000-0000-4000-8000-000000000001',
    'c2390000-0000-4000-8000-000000000001',
    'd2390000-0000-4000-8000-000000000001',
    'Orçamento alterado pelo fiscal',NULL,'sem_iva',
    'f2390000-0000-4000-8000-000000000001',
    '[{"descricao":"Trabalho teste","tipo_linha":"quantidade","quantidade":1,"unidade":"un","preco_unitario":110,"taxa_iva_id":"f2390000-0000-4000-8000-000000000001","modo_preco":"sem_iva","custos":[]}]'::jsonb
  ) $q$,
  '42501',NULL,
  'The fiscal cannot edit a budget version that contains internal costs'
);

SELECT set_config('request.jwt.claim.sub','a2390000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a2390000-0000-4000-8000-000000000002","role":"authenticated"}',true);
SELECT lives_ok(
  $q$ SELECT public.works_save_budget_version(
    'b2390000-0000-4000-8000-000000000001',
    'c2390000-0000-4000-8000-000000000001',
    'd2390000-0000-4000-8000-000000000001',
    'Orçamento actualizado pelo empreiteiro',NULL,'sem_iva',
    'f2390000-0000-4000-8000-000000000001',
    '[{"descricao":"Trabalho teste actualizado","tipo_linha":"quantidade","quantidade":1,"unidade":"un","preco_unitario":110,"taxa_iva_id":"f2390000-0000-4000-8000-000000000001","modo_preco":"sem_iva","custos":[{"categoria":"materiais","descricao":"Material preservado","quantidade":2,"unidade":"un","custo_unitario":12}]}]'::jsonb
  ) $q$,
  'The designated contractor can save a version with internal costs'
);

SELECT is((SELECT count(*)::integer FROM public.obras_orcamento_custos),1,
 'The contractor cost breakdown survives the version save');

SELECT ok(
  NOT has_table_privilege('authenticated','public.obras_orcamento_custos','INSERT')
  AND NOT has_table_privilege('authenticated','public.obras_orcamento_custos','UPDATE')
  AND NOT has_table_privilege('authenticated','public.obras_orcamento_custos','DELETE'),
  'Authenticated clients cannot write internal costs directly'
);

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;

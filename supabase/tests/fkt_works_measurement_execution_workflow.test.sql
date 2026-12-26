-- Behavioural tests for FKT Works measurement and reported-execution workflows.
-- Includes negative cases for author self-approval and self-confirmation.
-- Fixtures are rolled back; local/CI only.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,created_at,updated_at)
VALUES
 ('a1390000-0000-4000-8000-000000000001','authenticated','authenticated','works-contractor@example.test',now(),now()),
 ('a1390000-0000-4000-8000-000000000002','authenticated','authenticated','works-fiscal@example.test',now(),now()),
 ('a1390000-0000-4000-8000-000000000003','authenticated','authenticated','works-viewer@example.test',now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('b1390000-0000-4000-8000-000000000001','a1390000-0000-4000-8000-000000000001','obras','Measurement workflow test');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES ('b1390000-0000-4000-8000-000000000001','obras',true,'a1390000-0000-4000-8000-000000000001');

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES
 ('b1390000-0000-4000-8000-000000000001','a1390000-0000-4000-8000-000000000001','owner'),
 ('b1390000-0000-4000-8000-000000000001','a1390000-0000-4000-8000-000000000002','editor'),
 ('b1390000-0000-4000-8000-000000000001','a1390000-0000-4000-8000-000000000003','viewer')
ON CONFLICT (workspace_id,user_id) DO NOTHING;

INSERT INTO public.obras (id,workspace_id,nome)
VALUES ('c1390000-0000-4000-8000-000000000001','b1390000-0000-4000-8000-000000000001','Obra teste medições');

SELECT set_config('request.jwt.claim.sub','a1390000-0000-4000-8000-000000000001',true);

INSERT INTO public.obras_orcamento_aprovadores (workspace_id,obra_id,user_id,assigned_by)
VALUES ('b1390000-0000-4000-8000-000000000001','c1390000-0000-4000-8000-000000000001','a1390000-0000-4000-8000-000000000002','a1390000-0000-4000-8000-000000000001');

INSERT INTO public.obras_orcamentos (id,workspace_id,obra_id,titulo,tipo,created_by)
VALUES ('d1390000-0000-4000-8000-000000000001','b1390000-0000-4000-8000-000000000001','c1390000-0000-4000-8000-000000000001','Contrato aprovado','inicial','a1390000-0000-4000-8000-000000000001');

INSERT INTO public.obras_orcamento_versoes
 (id,orcamento_id,workspace_id,obra_id,numero_versao,estado,titulo,created_by)
VALUES ('e1390000-0000-4000-8000-000000000001','d1390000-0000-4000-8000-000000000001','b1390000-0000-4000-8000-000000000001','c1390000-0000-4000-8000-000000000001',1,'aprovado','Contrato aprovado','a1390000-0000-4000-8000-000000000001');

UPDATE public.obras_orcamentos
SET current_version_id='e1390000-0000-4000-8000-000000000001',
    approved_version_id='e1390000-0000-4000-8000-000000000001'
WHERE id='d1390000-0000-4000-8000-000000000001';

INSERT INTO public.obras_orcamento_linhas
 (id,orcamento_versao_id,workspace_id,obra_id,ordem,descricao,tipo_linha,quantidade,unidade,preco_unitario,created_by)
VALUES ('f1390000-0000-4000-8000-000000000001','e1390000-0000-4000-8000-000000000001','b1390000-0000-4000-8000-000000000001','c1390000-0000-4000-8000-000000000001',1,'Aplicação de revestimento','quantidade',100,'m2',25,'a1390000-0000-4000-8000-000000000001');

SELECT plan(22);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1390000-0000-4000-8000-000000000001',true);

SELECT lives_ok(
 $$ SELECT set_config('test.measurement_id', public.works_create_measurement(
   'b1390000-0000-4000-8000-000000000001','c1390000-0000-4000-8000-000000000001',
   'd1390000-0000-4000-8000-000000000001','e1390000-0000-4000-8000-000000000001',
   '2026-11-01','2026-11-30','2026-11-30','Medição de novembro',
   '[{"linha_orcamento_id":"f1390000-0000-4000-8000-000000000001","quantidade_periodo":12.5}]'::jsonb,
   '[]'::jsonb
 )::text,true) $$,
 'Assigned contractor can create a physical measurement with approved contract line'
);
SELECT is(
 (SELECT estado FROM public.obras_medicoes WHERE id=current_setting('test.measurement_id')::uuid),
 'rascunho','New measurement starts as draft'
);
SELECT is(
 (SELECT unidade_snapshot FROM public.obras_medicoes_linhas WHERE medicao_id=current_setting('test.measurement_id')::uuid),
 'm2','Measurement line snapshots the approved contract unit'
);
SELECT is(
 (SELECT descricao_snapshot FROM public.obras_medicoes_linhas WHERE medicao_id=current_setting('test.measurement_id')::uuid),
 'Aplicação de revestimento','Measurement line snapshots the approved contract description'
);
SELECT lives_ok(
 $$ SELECT public.works_submit_measurement(
   'b1390000-0000-4000-8000-000000000001','c1390000-0000-4000-8000-000000000001',
   current_setting('test.measurement_id')::uuid
 ) $$,
 'Measurement author can submit its draft'
);

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1390000-0000-4000-8000-000000000002',true);
SELECT set_config('test.self_measurement_id', public.works_create_measurement(
  'b1390000-0000-4000-8000-000000000001','c1390000-0000-4000-8000-000000000001',
  'd1390000-0000-4000-8000-000000000001','e1390000-0000-4000-8000-000000000001',
  '2027-01-01','2027-01-31','2027-01-31','Medição criada pelo próprio aprovador',
  '[{"linha_orcamento_id":"f1390000-0000-4000-8000-000000000001","quantidade_periodo":2}]'::jsonb,
  '[]'::jsonb
)::text,true);
SELECT lives_ok(
 $$ SELECT public.works_submit_measurement(
   'b1390000-0000-4000-8000-000000000001','c1390000-0000-4000-8000-000000000001',
   current_setting('test.self_measurement_id')::uuid
 ) $$,
 'Designated approver can submit a measurement they authored'
);
SELECT throws_ok(
 $$ SELECT public.works_decide_measurement(
   'b1390000-0000-4000-8000-000000000001','c1390000-0000-4000-8000-000000000001',
   current_setting('test.self_measurement_id')::uuid,'aprovada','Auto-aprovação'
 ) $$,
 '42501',NULL,'Measurement author cannot approve their own submission even when designated approver'
);

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1390000-0000-4000-8000-000000000002',true);
SELECT lives_ok(
 $ SELECT public.works_decide_measurement(
   'b1390000-0000-4000-8000-000000000001','c1390000-0000-4000-8000-000000000001',
   current_setting('test.measurement_id')::uuid,'aprovada','Conferida em obra'
 ) $$,
 'Designated fiscal approver can approve a submitted measurement'
);
SELECT is(
 (SELECT estado FROM public.obras_medicoes WHERE id=current_setting('test.measurement_id')::uuid),
 'aprovada','Measurement approval is persisted'
);
SELECT is(
 (SELECT count(*)::integer FROM public.obras_medicao_eventos WHERE medicao_id=current_setting('test.measurement_id')::uuid),
 3,'Measurement creation, submission and decision are all audited'
);

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1390000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $$ SELECT set_config('test.execution_id', public.works_create_execution(
   'b1390000-0000-4000-8000-000000000001','c1390000-0000-4000-8000-000000000001',
   'd1390000-0000-4000-8000-000000000001','e1390000-0000-4000-8000-000000000001',
   '2026-11-01','2026-11-30','2026-11-30','Execução reportada em novembro',
   '[{"linha_orcamento_id":"f1390000-0000-4000-8000-000000000001","quantidade_reportada":10}]'::jsonb
 )::text,true) $$,
 'Assigned contractor can create a separate reported-execution record'
);
SELECT is(
 (SELECT unidade_snapshot FROM public.obras_execucoes_linhas WHERE execucao_id=current_setting('test.execution_id')::uuid),
 'm2','Execution line snapshots the approved contract unit'
);
SELECT is(
 (SELECT descricao_snapshot FROM public.obras_execucoes_linhas WHERE execucao_id=current_setting('test.execution_id')::uuid),
 'Aplicação de revestimento','Execution line snapshots the approved contract description'
);
SELECT lives_ok(
 $$ SELECT public.works_submit_execution(
   'b1390000-0000-4000-8000-000000000001','c1390000-0000-4000-8000-000000000001',
   current_setting('test.execution_id')::uuid
 ) $$,
 'Execution author can submit its draft'
);

RESET ROLE;
INSERT INTO public.obras_orcamento_aprovadores (workspace_id,obra_id,user_id,assigned_by)
VALUES ('b1390000-0000-4000-8000-000000000001','c1390000-0000-4000-8000-000000000001','a1390000-0000-4000-8000-000000000001','a1390000-0000-4000-8000-000000000001');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1390000-0000-4000-8000-000000000001',true);
SELECT throws_ok(
 $ SELECT public.works_decide_execution(
   'b1390000-0000-4000-8000-000000000001','c1390000-0000-4000-8000-000000000001',
   current_setting('test.execution_id')::uuid,'confirmada','Auto-confirmação'
 ) $,
 '42501',NULL,'Execution author cannot confirm their own submission even when designated approver'
);
DELETE FROM public.obras_orcamento_aprovadores
WHERE workspace_id='b1390000-0000-4000-8000-000000000001'
  AND obra_id='c1390000-0000-4000-8000-000000000001'
  AND user_id='a1390000-0000-4000-8000-000000000001';

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1390000-0000-4000-8000-000000000002',true);
SELECT set_config('test.self_execution_id', public.works_create_execution(
  'b1390000-0000-4000-8000-000000000001','c1390000-0000-4000-8000-000000000001',
  'd1390000-0000-4000-8000-000000000001','e1390000-0000-4000-8000-000000000001',
  '2027-01-01','2027-01-31','2027-01-31','Execução criada pelo próprio aprovador',
  '[{"linha_orcamento_id":"f1390000-0000-4000-8000-000000000001","quantidade_reportada":2}]'::jsonb
)::text,true);
SELECT lives_ok(
 $$ SELECT public.works_submit_execution(
   'b1390000-0000-4000-8000-000000000001','c1390000-0000-4000-8000-000000000001',
   current_setting('test.self_execution_id')::uuid
 ) $$,
 'Designated approver can submit an execution they authored'
);
SELECT throws_ok(
 $$ SELECT public.works_decide_execution(
   'b1390000-0000-4000-8000-000000000001','c1390000-0000-4000-8000-000000000001',
   current_setting('test.self_execution_id')::uuid,'confirmada','Auto-confirmação'
 ) $$,
 '42501',NULL,'Execution author cannot confirm their own submission even when designated approver'
);

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1390000-0000-4000-8000-000000000002',true);
SELECT lives_ok(
 $ SELECT public.works_decide_execution(
   'b1390000-0000-4000-8000-000000000001','c1390000-0000-4000-8000-000000000001',
   current_setting('test.execution_id')::uuid,'confirmada','Execução observada'
 ) $$,
 'Designated fiscal approver can confirm reported execution'
);
SELECT is(
 (SELECT estado FROM public.obras_execucoes WHERE id=current_setting('test.execution_id')::uuid),
 'confirmada','Execution confirmation is persisted separately from measurement'
);
SELECT is(
 (SELECT count(*)::integer FROM public.obras_execucao_eventos WHERE execucao_id=current_setting('test.execution_id')::uuid),
 3,'Execution creation, submission and confirmation are all audited'
);

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1390000-0000-4000-8000-000000000002',true);
SELECT lives_ok(
 $$ SELECT public.works_create_measurement(
   'b1390000-0000-4000-8000-000000000001','c1390000-0000-4000-8000-000000000001',
   'd1390000-0000-4000-8000-000000000001','e1390000-0000-4000-8000-000000000001',
   '2026-12-01','2026-12-31','2026-12-31',NULL,
   '[{"linha_orcamento_id":"f1390000-0000-4000-8000-000000000001","quantidade_periodo":1}]'::jsonb,'[]'::jsonb
 ) $$,
  'Editor with Core write permission can create a measurement without a professional profile'
);
SELECT set_config('request.jwt.claim.sub','a1390000-0000-4000-8000-000000000001',true);
SELECT throws_ok(
 $$ SELECT public.works_decide_execution(
   'b1390000-0000-4000-8000-000000000001','c1390000-0000-4000-8000-000000000001',
   current_setting('test.execution_id')::uuid,'confirmada',NULL
 ) $$,
 '42501',NULL,'Owner without explicit approver assignment cannot decide execution'
);

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1390000-0000-4000-8000-000000000003',true);
SELECT throws_ok(
 $$ SELECT public.works_create_measurement(
   'b1390000-0000-4000-8000-000000000001','c1390000-0000-4000-8000-000000000001',
   'd1390000-0000-4000-8000-000000000001','e1390000-0000-4000-8000-000000000001',
   '2026-11-01','2026-11-30','2026-11-30',NULL,
   '[{"linha_orcamento_id":"f1390000-0000-4000-8000-000000000001","quantidade_periodo":1}]'::jsonb,'[]'::jsonb
 ) $$,
 '42501',NULL,'Viewer cannot create a measurement'
);

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;

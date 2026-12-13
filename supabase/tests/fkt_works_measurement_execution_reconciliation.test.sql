-- Behavioural tests for immutable Works measurement/execution reconciliation.
-- All fixtures are local to this test transaction and rolled back.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,created_at,updated_at)
VALUES
 ('a1500000-0000-4000-8000-000000000001','authenticated','authenticated','works-contractor-reconciliation@example.test',now(),now()),
 ('a1500000-0000-4000-8000-000000000002','authenticated','authenticated','works-fiscal-reconciliation@example.test',now(),now()),
 ('a1500000-0000-4000-8000-000000000003','authenticated','authenticated','works-editor-unassigned-reconciliation@example.test',now(),now()),
 ('a1500000-0000-4000-8000-000000000004','authenticated','authenticated','works-editor-nonfiscal-reconciliation@example.test',now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('b1500000-0000-4000-8000-000000000001','a1500000-0000-4000-8000-000000000001','obras','Reconciliation test');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES ('b1500000-0000-4000-8000-000000000001','obras',true,'a1500000-0000-4000-8000-000000000001');

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES
 ('b1500000-0000-4000-8000-000000000001','a1500000-0000-4000-8000-000000000001','owner'),
 ('b1500000-0000-4000-8000-000000000001','a1500000-0000-4000-8000-000000000002','editor'),
 ('b1500000-0000-4000-8000-000000000001','a1500000-0000-4000-8000-000000000003','editor'),
 ('b1500000-0000-4000-8000-000000000001','a1500000-0000-4000-8000-000000000004','editor')
ON CONFLICT (workspace_id,user_id) DO NOTHING;

INSERT INTO public.obras (id,workspace_id,nome)
VALUES ('c1500000-0000-4000-8000-000000000001','b1500000-0000-4000-8000-000000000001','Obra reconciliação');

SELECT set_config('request.jwt.claim.sub','a1500000-0000-4000-8000-000000000001',true);

INSERT INTO public.obras_perfis_profissionais
 (workspace_id,obra_id,user_id,perfil,assigned_by)
VALUES ('b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001','a1500000-0000-4000-8000-000000000002','fiscal','a1500000-0000-4000-8000-000000000001');

INSERT INTO public.obras_orcamento_aprovadores (workspace_id,obra_id,user_id,assigned_by)
VALUES ('b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001','a1500000-0000-4000-8000-000000000002','a1500000-0000-4000-8000-000000000001');

INSERT INTO public.obras_orcamentos (id,workspace_id,obra_id,titulo,tipo,created_by)
VALUES ('d1500000-0000-4000-8000-000000000001','b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001','Contrato reconciliação','inicial','a1500000-0000-4000-8000-000000000001');

INSERT INTO public.obras_orcamento_versoes
 (id,orcamento_id,workspace_id,obra_id,numero_versao,estado,titulo,created_by)
VALUES ('e1500000-0000-4000-8000-000000000001','d1500000-0000-4000-8000-000000000001','b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001',1,'aprovado','Contrato reconciliação','a1500000-0000-4000-8000-000000000001');

UPDATE public.obras_orcamentos
SET current_version_id='e1500000-0000-4000-8000-000000000001',
    approved_version_id='e1500000-0000-4000-8000-000000000001'
WHERE id='d1500000-0000-4000-8000-000000000001';

INSERT INTO public.obras_orcamento_linhas
 (id,orcamento_versao_id,workspace_id,obra_id,ordem,descricao,tipo_linha,quantidade,unidade,preco_unitario,created_by)
VALUES ('f1500000-0000-4000-8000-000000000001','e1500000-0000-4000-8000-000000000001','b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001',1,'Aplicação de revestimento','quantidade',100,'m2',25,'a1500000-0000-4000-8000-000000000001');

INSERT INTO public.obras_documentos (id,workspace_id,obra_id,titulo,created_by)
VALUES ('d2500000-0000-4000-8000-000000000001','b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001','Evidência de reconciliação','a1500000-0000-4000-8000-000000000001');

INSERT INTO public.obras_documento_versoes
 (id,documento_id,workspace_id,obra_id,numero_versao,storage_path,nome_ficheiro,mime_type,tamanho_bytes,uploaded_by)
VALUES ('d3500000-0000-4000-8000-000000000001','d2500000-0000-4000-8000-000000000001','b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001',1,'b1500000-0000-4000-8000-000000000001/c1500000-0000-4000-8000-000000000001/reconciliation.pdf','reconciliation.pdf','application/pdf',100,'a1500000-0000-4000-8000-000000000001');

INSERT INTO public.obras_medicoes
 (id,workspace_id,obra_id,orcamento_id,versao_contratual_id,periodo_inicio,periodo_fim,data_medicao,estado,submetida_por,submetida_em,decidida_por,decidida_em,created_by)
VALUES
 ('a4500000-0000-4000-8000-000000000001','b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001','d1500000-0000-4000-8000-000000000001','e1500000-0000-4000-8000-000000000001','2026-10-01','2026-10-31','2026-10-31','aprovada','a1500000-0000-4000-8000-000000000001',now(),'a1500000-0000-4000-8000-000000000002',now(),'a1500000-0000-4000-8000-000000000001'),
 ('a4500000-0000-4000-8000-000000000002','b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001','d1500000-0000-4000-8000-000000000001','e1500000-0000-4000-8000-000000000001','2026-11-01','2026-11-30','2026-11-30','aprovada','a1500000-0000-4000-8000-000000000001',now(),'a1500000-0000-4000-8000-000000000002',now(),'a1500000-0000-4000-8000-000000000001');

INSERT INTO public.obras_medicoes_linhas
 (id,medicao_id,workspace_id,obra_id,linha_orcamento_id,quantidade_periodo,unidade_snapshot,descricao_snapshot,created_by)
VALUES
 ('a5500000-0000-4000-8000-000000000001','a4500000-0000-4000-8000-000000000001','b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001','f1500000-0000-4000-8000-000000000001',10,'m2','Aplicação de revestimento','a1500000-0000-4000-8000-000000000001'),
 ('a5500000-0000-4000-8000-000000000002','a4500000-0000-4000-8000-000000000002','b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001','f1500000-0000-4000-8000-000000000001',6,'m2','Aplicação de revestimento','a1500000-0000-4000-8000-000000000001');

INSERT INTO public.obras_execucoes
 (id,workspace_id,obra_id,orcamento_id,versao_contratual_id,periodo_inicio,periodo_fim,data_execucao,estado,reportada_por,reportada_em,confirmada_por,confirmada_em,created_by)
VALUES
 ('a6500000-0000-4000-8000-000000000001','b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001','d1500000-0000-4000-8000-000000000001','e1500000-0000-4000-8000-000000000001','2026-10-01','2026-10-31','2026-10-31','confirmada','a1500000-0000-4000-8000-000000000001',now(),'a1500000-0000-4000-8000-000000000002',now(),'a1500000-0000-4000-8000-000000000001'),
 ('a6500000-0000-4000-8000-000000000002','b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001','d1500000-0000-4000-8000-000000000001','e1500000-0000-4000-8000-000000000001','2026-11-01','2026-11-30','2026-11-30','confirmada','a1500000-0000-4000-8000-000000000001',now(),'a1500000-0000-4000-8000-000000000002',now(),'a1500000-0000-4000-8000-000000000001');

INSERT INTO public.obras_execucoes_linhas
 (id,execucao_id,workspace_id,obra_id,linha_orcamento_id,quantidade_reportada,unidade_snapshot,descricao_snapshot,created_by)
VALUES
 ('a7500000-0000-4000-8000-000000000001','a6500000-0000-4000-8000-000000000001','b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001','f1500000-0000-4000-8000-000000000001',8,'m2','Aplicação de revestimento','a1500000-0000-4000-8000-000000000001'),
 ('a7500000-0000-4000-8000-000000000002','a6500000-0000-4000-8000-000000000002','b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001','f1500000-0000-4000-8000-000000000001',5,'m2','Aplicação de revestimento','a1500000-0000-4000-8000-000000000001');

SELECT plan(58);
SELECT has_table('public','obras_medicao_execucao_reconciliacoes','Reconciliation facts table exists');
SELECT has_table('public','obras_medicao_execucao_reconciliacao_eventos','Append-only reconciliation events table exists');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.obras_medicao_execucao_reconciliacoes'::regclass),'Reconciliation facts enforce RLS');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.obras_medicao_execucao_reconciliacao_eventos'::regclass),'Reconciliation events enforce RLS');
SELECT has_function('public','works_create_measurement_execution_reconciliation',ARRAY['uuid','uuid','uuid','uuid','numeric','text','uuid','uuid']);
SELECT has_function('public','works_submit_measurement_execution_reconciliation',ARRAY['uuid','uuid','uuid']);
SELECT has_function('public','works_decide_measurement_execution_reconciliation',ARRAY['uuid','uuid','uuid','text','text']);
SELECT has_function('public','works_get_contract_line_reconciliation_summary',ARRAY['uuid','uuid','uuid']);


SELECT ok(
  pg_get_functiondef('private.works_create_measurement_execution_reconciliation(uuid,uuid,uuid,uuid,numeric,text,uuid,uuid)'::regprocedure)
    NOT LIKE '%obras_perfis_profissionais%'
    AND pg_get_functiondef('private.works_create_measurement_execution_reconciliation(uuid,uuid,uuid,uuid,numeric,text,uuid,uuid)'::regprocedure)
      LIKE '%obras_can_write%',
  'Reconciliation creation uses Core workspace write permission, not a Fiscal/Empreiteiro security profile'
);
SELECT ok(
  pg_get_functiondef('private.works_create_no_overlap_measurement_execution_reconciliation(uuid,uuid,uuid,uuid,text,uuid)'::regprocedure)
    NOT LIKE '%obras_perfis_profissionais%'
    AND pg_get_functiondef('private.works_create_no_overlap_measurement_execution_reconciliation(uuid,uuid,uuid,uuid,text,uuid)'::regprocedure)
      LIKE '%obras_can_write%',
  'No-overlap declarations use Core workspace write permission'
);
SELECT ok(
  pg_get_functiondef('private.works_submit_measurement_execution_reconciliation(uuid,uuid,uuid)'::regprocedure)
    NOT LIKE '%obras_perfis_profissionais%'
    AND pg_get_functiondef('private.works_submit_measurement_execution_reconciliation(uuid,uuid,uuid)'::regprocedure)
      LIKE '%created_by%',
  'Reconciliation submission uses Core write permission and record authorship'
);
SELECT ok(
  pg_get_functiondef('private.works_decide_measurement_execution_reconciliation(uuid,uuid,uuid,text,text)'::regprocedure)
    LIKE '%obras_perfis_profissionais%'
    AND pg_get_functiondef('private.works_decide_measurement_execution_reconciliation(uuid,uuid,uuid,text,text)'::regprocedure)
      LIKE '%perfil=''fiscal''%'
    AND pg_get_functiondef('private.works_decide_measurement_execution_reconciliation(uuid,uuid,uuid,text,text)'::regprocedure)
      LIKE '%obras_orcamento_aprovadores%'
    AND pg_get_functiondef('private.works_decide_measurement_execution_reconciliation(uuid,uuid,uuid,text,text)'::regprocedure)
      LIKE '%created_by = v_actor%',
  'Reconciliation decisions require a Fiscal profile, an assigned approver, and an actor different from the author'
);


SELECT ok((SELECT prosecdef AND proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid='private.works_decide_measurement_execution_reconciliation(uuid,uuid,uuid,text,text)'::regprocedure),'Decision RPC is SECURITY DEFINER with an empty search_path');
SELECT ok((SELECT count(*)=2 FROM pg_trigger WHERE tgname IN ('obras_medicao_execucao_reconciliacoes_immutable','obras_medicao_execucao_reconciliacao_eventos_immutable') AND NOT tgisinternal),'Both reconciliation tables have immutable triggers');
SELECT ok(NOT has_table_privilege('authenticated','public.obras_medicao_execucao_reconciliacoes','INSERT'),'Authenticated clients cannot insert reconciliation facts directly');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1500000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $$ SELECT set_config('test.rec1',public.works_create_measurement_execution_reconciliation(
   'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001',
   'a5500000-0000-4000-8000-000000000001','a7500000-0000-4000-8000-000000000001',
   3,'Sobreposição verificada no local','d3500000-0000-4000-8000-000000000001',NULL
 )::text,true) $$,
 'Workspace writer can propose a reconciliation for approved and confirmed lines'
);
SELECT lives_ok(
 $$ SELECT public.works_submit_measurement_execution_reconciliation(
   'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001',
   current_setting('test.rec1')::uuid
 ) $$,
 'Author can submit a reconciliation'
);
SELECT is(
 (SELECT tipo_evento FROM public.obras_medicao_execucao_reconciliacao_eventos
  WHERE reconciliacao_id=current_setting('test.rec1')::uuid ORDER BY evento_numero DESC LIMIT 1),
 'submetida','Submission is appended to the event history'
);
SELECT throws_ok(
 $$ SELECT public.works_decide_measurement_execution_reconciliation(
   'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001',
   current_setting('test.rec1')::uuid,'aprovada',NULL
 ) $$,
 '42501',NULL,'Author cannot approve their own reconciliation'
);

-- A writer explicitly designated as approver still cannot decide without the Fiscal profile.
RESET ROLE;
UPDATE public.obras_orcamento_aprovadores
SET user_id='a1500000-0000-4000-8000-000000000004'
WHERE obra_id='c1500000-0000-4000-8000-000000000001';

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1500000-0000-4000-8000-000000000004',true);
SELECT throws_ok(
 $$ SELECT public.works_decide_measurement_execution_reconciliation(
   'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001',
   current_setting('test.rec1')::uuid,'aprovada',NULL
 ) $$,
 '42501',NULL,'Designated approver without Fiscal profile cannot decide a reconciliation'
);

RESET ROLE;
UPDATE public.obras_orcamento_aprovadores
SET user_id='a1500000-0000-4000-8000-000000000002'
WHERE obra_id='c1500000-0000-4000-8000-000000000001';

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1500000-0000-4000-8000-000000000003',true);
SELECT throws_ok(
 $$ SELECT public.works_decide_measurement_execution_reconciliation(
   'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001',
   current_setting('test.rec1')::uuid,'aprovada',NULL
 ) $$,
 '42501',NULL,'Workspace writer without an explicit approver assignment cannot decide a reconciliation'
);

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1500000-0000-4000-8000-000000000002',true);
SELECT lives_ok(
 $$ SELECT public.works_decide_measurement_execution_reconciliation(
   'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001',
   current_setting('test.rec1')::uuid,'aprovada','Sobreposição confirmada'
 ) $$,
 'Designated workspace approver can approve a submitted reconciliation'
);
SELECT is(
 (SELECT tipo_evento FROM public.obras_medicao_execucao_reconciliacao_eventos
  WHERE reconciliacao_id=current_setting('test.rec1')::uuid ORDER BY evento_numero DESC LIMIT 1),
 'aprovada','Approval is appended to the event history'
);

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1500000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $$ SELECT set_config('test.rec2',public.works_create_measurement_execution_reconciliation(
   'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001',
   'a5500000-0000-4000-8000-000000000001','a7500000-0000-4000-8000-000000000002',
   2,'Segunda execução parcial','d3500000-0000-4000-8000-000000000001',NULL
 )::text,true) $$,
 'One measurement line can reconcile with a second execution line'
);
SELECT lives_ok(
 $$ SELECT public.works_submit_measurement_execution_reconciliation(
   'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001',
   current_setting('test.rec2')::uuid
 ) $$,
 'Second partial relation can be submitted'
);

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1500000-0000-4000-8000-000000000002',true);
SELECT lives_ok(
 $$ SELECT public.works_decide_measurement_execution_reconciliation(
   'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001',
   current_setting('test.rec2')::uuid,'aprovada',NULL
 ) $$,
 'Second partial relation can be approved'
);

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1500000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $$ SELECT set_config('test.rec3',public.works_create_measurement_execution_reconciliation(
   'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001',
   'a5500000-0000-4000-8000-000000000002','a7500000-0000-4000-8000-000000000001',
   1,'Segunda medição parcial','d3500000-0000-4000-8000-000000000001',NULL
 )::text,true) $$,
 'One execution line can reconcile with a second measurement line'
);
SELECT lives_ok(
 $$ SELECT public.works_submit_measurement_execution_reconciliation(
   'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001',
   current_setting('test.rec3')::uuid
 ) $$,
 'Third many-to-many relation can be submitted'
);

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1500000-0000-4000-8000-000000000002',true);
SELECT lives_ok(
 $$ SELECT public.works_decide_measurement_execution_reconciliation(
   'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001',
   current_setting('test.rec3')::uuid,'aprovada',NULL
 ) $$,
 'Third many-to-many relation can be approved'
);

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1500000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $$ SELECT set_config('test.no_overlap',public.works_create_no_overlap_measurement_execution_reconciliation(
   'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001',
   'a5500000-0000-4000-8000-000000000002','a7500000-0000-4000-8000-000000000002',
   'As quantidades correspondem a períodos físicos distintos, sem sobreposição','d3500000-0000-4000-8000-000000000001'
 )::text,true) $$,
 'Workspace writer can explicitly declare that a source pair has no overlap'
);
SELECT lives_ok(
 $$ SELECT public.works_submit_measurement_execution_reconciliation(
   'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001',
   current_setting('test.no_overlap')::uuid
 ) $$,
 'No-overlap declaration can be submitted'
);

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1500000-0000-4000-8000-000000000002',true);
SELECT lives_ok(
 $$ SELECT public.works_decide_measurement_execution_reconciliation(
   'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001',
   current_setting('test.no_overlap')::uuid,'aprovada','Ausência de sobreposição confirmada'
 ) $$,
 'Designated workspace approver can approve an explicit no-overlap declaration'
);
SELECT is(
 (SELECT tipo_registo FROM public.obras_medicao_execucao_reconciliacoes WHERE id=current_setting('test.no_overlap')::uuid),
 'sem_sobreposicao','No-overlap declaration remains a distinct immutable fact'
);

RESET ROLE;
SELECT is((SELECT count(*) FROM public.obras_medicoes m
 WHERE m.workspace_id='b1500000-0000-4000-8000-000000000001'
   AND m.obra_id='c1500000-0000-4000-8000-000000000001'
   AND m.orcamento_id='d1500000-0000-4000-8000-000000000001'
   AND m.estado='aprovada'),2::bigint,'Approved measurement headers match the base budget');
SELECT is((SELECT count(*) FROM public.obras_execucoes e
 WHERE e.workspace_id='b1500000-0000-4000-8000-000000000001'
   AND e.obra_id='c1500000-0000-4000-8000-000000000001'
   AND e.orcamento_id='d1500000-0000-4000-8000-000000000001'
   AND e.estado='confirmada'),2::bigint,'Confirmed execution headers match the base budget');
SELECT is((SELECT orcamento_id FROM public.obras_orcamento_versoes
 WHERE id='e1500000-0000-4000-8000-000000000001'),
 'd1500000-0000-4000-8000-000000000001'::uuid,'Target version resolves to the expected base budget');

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1500000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $$ SELECT set_config('test.adjustment',public.works_create_measurement_execution_reconciliation(
   'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001',
   'a5500000-0000-4000-8000-000000000001','a7500000-0000-4000-8000-000000000001',
   -1,'Correcção de sobreposição após nova verificação','d3500000-0000-4000-8000-000000000001',
   current_setting('test.rec1')::uuid
 )::text,true) $$,
 'A correction is a new signed adjustment linked to the approved original'
);
SELECT lives_ok(
 $$ SELECT public.works_submit_measurement_execution_reconciliation(
   'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001',
   current_setting('test.adjustment')::uuid
 ) $$,
 'Correction can be submitted without rewriting the original'
);

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1500000-0000-4000-8000-000000000002',true);
SELECT lives_ok(
 $$ SELECT public.works_decide_measurement_execution_reconciliation(
   'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001',
   current_setting('test.adjustment')::uuid,'aprovada','Ajuste aceite'
 ) $$,
 'Designated workspace approver can approve the correction as a separate immutable record'
);
SELECT is(
 (SELECT quantidade_delta FROM public.obras_medicao_execucao_reconciliacoes
  WHERE id=current_setting('test.rec1')::uuid),
 3::numeric,'Approved correction leaves the original overlap fact unchanged'
);
SELECT is(
 (SELECT count(*) FROM public.obras_medicao_execucao_reconciliacao_eventos
  WHERE reconciliacao_id=current_setting('test.rec1')::uuid AND tipo_evento='aprovada'),
 1::bigint,'Original approval event remains in the append-only history'
);

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1500000-0000-4000-8000-000000000001',true);
SELECT is(
 (SELECT quantidade_medida FROM public.works_get_contract_line_reconciliation_summary(
  'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001','e1500000-0000-4000-8000-000000000001'
  ) WHERE linha_orcamento_id='f1500000-0000-4000-8000-000000000001'),
 16::numeric,'Summary follows approved measurement rows'
);
SELECT is(
 (SELECT quantidade_executada FROM public.works_get_contract_line_reconciliation_summary(
  'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001','e1500000-0000-4000-8000-000000000001'
  ) WHERE linha_orcamento_id='f1500000-0000-4000-8000-000000000001'),
 13::numeric,'Summary follows confirmed execution rows'
);
SELECT is(
 (SELECT quantidade_sobreposta FROM public.works_get_contract_line_reconciliation_summary(
  'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001','e1500000-0000-4000-8000-000000000001'
  ) WHERE linha_orcamento_id='f1500000-0000-4000-8000-000000000001'),
 5::numeric,'Summary nets approved overlap and the approved correction'
);
SELECT is(
 (SELECT quantidade_fisica_total FROM public.works_get_contract_line_reconciliation_summary(
  'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001','e1500000-0000-4000-8000-000000000001'
  ) WHERE linha_orcamento_id='f1500000-0000-4000-8000-000000000001'),
 24::numeric,'Summary returns physical union only after all pairs are classified'
);
SELECT is(
 (SELECT reconciliacao_completa FROM public.works_get_contract_line_reconciliation_summary(
  'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001','e1500000-0000-4000-8000-000000000001'
  ) WHERE linha_orcamento_id='f1500000-0000-4000-8000-000000000001'),
 true,'All measurement/execution pairs have an approved decision'
);
SELECT is(
 (SELECT pares_pendentes FROM public.works_get_contract_line_reconciliation_summary(
  'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001','e1500000-0000-4000-8000-000000000001'
  ) WHERE linha_orcamento_id='f1500000-0000-4000-8000-000000000001'),
 0,'Complete pair matrix has no pending pairs'
);
SELECT is(
 (SELECT fontes_sem_linhagem FROM public.works_get_contract_line_reconciliation_summary(
  'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001','e1500000-0000-4000-8000-000000000001'
  ) WHERE linha_orcamento_id='f1500000-0000-4000-8000-000000000001'),
 0,'All source lines map to the target contract version'
);

RESET ROLE;
INSERT INTO public.obras_medicoes
 (id,workspace_id,obra_id,orcamento_id,versao_contratual_id,periodo_inicio,periodo_fim,data_medicao,estado,submetida_por,submetida_em,decidida_por,decidida_em,created_by)
VALUES ('a4500000-0000-4000-8000-000000000003','b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001','d1500000-0000-4000-8000-000000000001','e1500000-0000-4000-8000-000000000001','2026-12-01','2026-12-31','2026-12-31','aprovada','a1500000-0000-4000-8000-000000000001',now(),'a1500000-0000-4000-8000-000000000002',now(),'a1500000-0000-4000-8000-000000000001');
INSERT INTO public.obras_medicoes_linhas
 (id,medicao_id,workspace_id,obra_id,linha_orcamento_id,quantidade_periodo,unidade_snapshot,descricao_snapshot,created_by)
VALUES ('a5500000-0000-4000-8000-000000000003','a4500000-0000-4000-8000-000000000003','b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001','f1500000-0000-4000-8000-000000000001',4,'m2','Aplicação de revestimento','a1500000-0000-4000-8000-000000000001');

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1500000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $$ SELECT set_config('test.over_limit',public.works_create_measurement_execution_reconciliation(
   'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001',
   'a5500000-0000-4000-8000-000000000003','a7500000-0000-4000-8000-000000000002',
   7,'Proposta acima da quantidade disponível','d3500000-0000-4000-8000-000000000001',NULL
 )::text,true) $$,
 'A draft can be recorded before quantitative validation at submission'
);
SELECT throws_ok(
 $$ SELECT public.works_submit_measurement_execution_reconciliation(
   'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001',
   current_setting('test.over_limit')::uuid
 ) $$,
 '23514',NULL,'Submission blocks overlap above the execution line quantity'
);
SELECT ok(
 (SELECT NOT reconciliacao_completa FROM public.works_get_contract_line_reconciliation_summary(
  'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001','e1500000-0000-4000-8000-000000000001'
  ) WHERE linha_orcamento_id='f1500000-0000-4000-8000-000000000001'),
 'An unclassified source pair blocks the physical total'
);
SELECT ok(
 (SELECT quantidade_fisica_total IS NULL FROM public.works_get_contract_line_reconciliation_summary(
  'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001','e1500000-0000-4000-8000-000000000001'
  ) WHERE linha_orcamento_id='f1500000-0000-4000-8000-000000000001'),
 'Physical total is not returned when a source pair is unresolved'
);
SELECT is(
 (SELECT pares_pendentes FROM public.works_get_contract_line_reconciliation_summary(
  'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001','e1500000-0000-4000-8000-000000000001'
  ) WHERE linha_orcamento_id='f1500000-0000-4000-8000-000000000001'),
 2,'Both new source pairs remain pending until explicitly classified'
);


RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1500000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $$ SELECT set_config('test.over_correction',public.works_create_measurement_execution_reconciliation(
   'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001',
   'a5500000-0000-4000-8000-000000000001','a7500000-0000-4000-8000-000000000001',
   -3,'Tentativa de correcção superior à sobreposição original','d3500000-0000-4000-8000-000000000001',
   current_setting('test.rec1')::uuid
 )::text,true) $$,
 'A correction proposal can be recorded for review'
);
SELECT throws_ok(
 $$ SELECT public.works_submit_measurement_execution_reconciliation(
   'b1500000-0000-4000-8000-000000000001','c1500000-0000-4000-8000-000000000001',
   current_setting('test.over_correction')::uuid
 ) $$,
 '23514',NULL,'Negative correction cannot exceed the remaining amount of its original overlap'
);

RESET ROLE;
SELECT is(
 (SELECT sum(r.quantidade_delta) FROM public.obras_medicao_execucao_reconciliacoes r
  WHERE private.works_reconciliation_state(r.id)='aprovada'),
 5::numeric,'Approved overlap plus correction equals the net overlap without changing source records'
);
SELECT throws_ok(
 $$ UPDATE public.obras_medicao_execucao_reconciliacoes
    SET justificacao='alterada' WHERE id=current_setting('test.rec1')::uuid $$,
 '55000',NULL,'Reconciliation facts cannot be updated'
);
SELECT throws_ok(
 $$ UPDATE public.obras_medicao_execucao_reconciliacao_eventos
    SET observacao='alterada' WHERE reconciliacao_id=current_setting('test.rec1')::uuid $$,
 '55000',NULL,'Reconciliation events cannot be updated'
);

SELECT * FROM finish();
ROLLBACK;

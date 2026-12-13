-- FKT Works budget approval notifications: behavioural tenant and recipient isolation.
-- Fixtures are rolled back; local/CI only.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,created_at,updated_at)
VALUES
 ('a1380000-0000-4000-8000-000000000001','authenticated','authenticated','budget-owner-a@example.test',now(),now()),
 ('a1380000-0000-4000-8000-000000000002','authenticated','authenticated','budget-approver-a@example.test',now(),now()),
 ('a1380000-0000-4000-8000-000000000003','authenticated','authenticated','budget-owner-b@example.test',now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES
 ('b1380000-0000-4000-8000-000000000001','a1380000-0000-4000-8000-000000000001','obras','Budget approval tenant A'),
 ('b1380000-0000-4000-8000-000000000002','a1380000-0000-4000-8000-000000000003','obras','Budget approval tenant B');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active)
VALUES ('b1380000-0000-4000-8000-000000000001','obras',true),
('b1380000-0000-4000-8000-000000000002','obras',true);

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES
 ('b1380000-0000-4000-8000-000000000001','a1380000-0000-4000-8000-000000000002','editor');

INSERT INTO public.obras (id,workspace_id,nome)
VALUES
 ('c1380000-0000-4000-8000-000000000001','b1380000-0000-4000-8000-000000000001','Obra A'),
 ('c1380000-0000-4000-8000-000000000002','b1380000-0000-4000-8000-000000000002','Obra B');

INSERT INTO public.obras_orcamentos (id,workspace_id,obra_id,titulo,created_by)
VALUES
 ('d1380000-0000-4000-8000-000000000001','b1380000-0000-4000-8000-000000000001','c1380000-0000-4000-8000-000000000001','Orçamento A','a1380000-0000-4000-8000-000000000001'),
 ('d1380000-0000-4000-8000-000000000002','b1380000-0000-4000-8000-000000000002','c1380000-0000-4000-8000-000000000002','Orçamento B','a1380000-0000-4000-8000-000000000003');

INSERT INTO public.obras_orcamento_versoes
 (id,orcamento_id,workspace_id,obra_id,numero_versao,estado,titulo,created_by)
VALUES
 ('e1380000-0000-4000-8000-000000000001','d1380000-0000-4000-8000-000000000001','b1380000-0000-4000-8000-000000000001','c1380000-0000-4000-8000-000000000001',1,'pendente_aprovacao','Orçamento A','a1380000-0000-4000-8000-000000000001'),
 ('e1380000-0000-4000-8000-000000000002','d1380000-0000-4000-8000-000000000002','b1380000-0000-4000-8000-000000000002','c1380000-0000-4000-8000-000000000002',1,'pendente_aprovacao','Orçamento B','a1380000-0000-4000-8000-000000000003');

UPDATE public.obras_orcamentos SET current_version_id='e1380000-0000-4000-8000-000000000001'
 WHERE id='d1380000-0000-4000-8000-000000000001';
UPDATE public.obras_orcamentos SET current_version_id='e1380000-0000-4000-8000-000000000002'
 WHERE id='d1380000-0000-4000-8000-000000000002';

INSERT INTO public.obras_orcamento_notificacoes
 (id,workspace_id,obra_id,orcamento_id,versao_id,destinatario_id,tipo,titulo,mensagem,created_by)
VALUES
 ('f1380000-0000-4000-8000-000000000001','b1380000-0000-4000-8000-000000000001','c1380000-0000-4000-8000-000000000001','d1380000-0000-4000-8000-000000000001','e1380000-0000-4000-8000-000000000001','a1380000-0000-4000-8000-000000000002','orcamento_pendente_aprovacao','Aprovador A','Notificação destinada ao membro A','a1380000-0000-4000-8000-000000000001'),
 ('f1380000-0000-4000-8000-000000000002','b1380000-0000-4000-8000-000000000001','c1380000-0000-4000-8000-000000000001','d1380000-0000-4000-8000-000000000001','e1380000-0000-4000-8000-000000000001','a1380000-0000-4000-8000-000000000001','orcamento_pendente_aprovacao','Owner A','Notificação destinada ao owner','a1380000-0000-4000-8000-000000000001'),
 ('f1380000-0000-4000-8000-000000000003','b1380000-0000-4000-8000-000000000002','c1380000-0000-4000-8000-000000000002','d1380000-0000-4000-8000-000000000002','e1380000-0000-4000-8000-000000000002','a1380000-0000-4000-8000-000000000003','orcamento_pendente_aprovacao','Owner B','Notificação de outro workspace','a1380000-0000-4000-8000-000000000003');

SELECT plan(5);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1380000-0000-4000-8000-000000000002',true);

SELECT is(
 (SELECT count(*)::integer FROM public.obras_orcamento_notificacoes),
 1,
 'A member sees only notifications addressed to that member in its workspace'
);
SELECT is(
 (SELECT count(*)::integer FROM public.obras_orcamento_notificacoes WHERE workspace_id='b1380000-0000-4000-8000-000000000002'),
 0,
 'A member cannot read approval notifications from another workspace'
);
SELECT throws_ok(
 $q$ SELECT public.works_mark_budget_notification_read('f1380000-0000-4000-8000-000000000002') $q$,
 '42501',NULL,
 'A member cannot mark another recipient notification as read'
);
SELECT lives_ok(
 $q$ SELECT public.works_mark_budget_notification_read('f1380000-0000-4000-8000-000000000001') $q$,
 'The intended recipient can mark its own notification as read'
);
SELECT ok(
 (SELECT lida_em IS NOT NULL FROM public.obras_orcamento_notificacoes
  WHERE id='f1380000-0000-4000-8000-000000000001'),
 'Mark-as-read is persisted for the intended recipient'
);

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;

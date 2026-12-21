-- Behavioural regression tests for FKT support replies and private attachments.
-- Run with: supabase test db --local. All fixtures are rolled back.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at,email_confirmed_at)
VALUES
 ('d6200000-0000-4000-8000-000000000001','authenticated','authenticated','support-requester-a@example.test','{}'::jsonb,now(),now(),now()),
 ('d6200000-0000-4000-8000-000000000002','authenticated','authenticated','support-requester-b@example.test','{}'::jsonb,now(),now(),now()),
 ('d6200000-0000-4000-8000-000000000003','authenticated','authenticated','support-global-admin@example.test','{}'::jsonb,now(),now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.fkt_global_admins(user_id,created_by,note)
VALUES ('d6200000-0000-4000-8000-000000000003',
        'd6200000-0000-4000-8000-000000000003',
        'Fixture pgTAP suporte');

INSERT INTO public.fkt_support_tickets
 (id,created_by,module,category,subject,description,status)
VALUES
 ('d6300000-0000-4000-8000-000000000001','d6200000-0000-4000-8000-000000000001',
  'core','technical','Pedido A resolvido','Descrição A','resolved'),
 ('d6300000-0000-4000-8000-000000000002','d6200000-0000-4000-8000-000000000002',
  'core','technical','Pedido B resolvido','Descrição B','resolved');

SELECT plan(11);

-- The requester reply must reopen the resolved ticket and create the matching audit event.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','d6200000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"d6200000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT lives_ok(
 $q$INSERT INTO public.fkt_support_messages(ticket_id,author_id,body)
    VALUES ('d6300000-0000-4000-8000-000000000001',
            'd6200000-0000-4000-8000-000000000001','Nova informação do requerente')$q$,
 'O requerente consegue responder ao seu pedido resolvido'
);
RESET ROLE;

SELECT is(
 (SELECT status FROM public.fkt_support_tickets
  WHERE id='d6300000-0000-4000-8000-000000000001'),
 'open',
 'A resposta do requerente reabre o pedido'
);
SELECT ok(
 EXISTS (
   SELECT 1 FROM public.fkt_support_ticket_events
   WHERE ticket_id='d6300000-0000-4000-8000-000000000001'
     AND event_type='status_changed'
     AND old_status='resolved'
     AND new_status='open'
     AND actor_id='d6200000-0000-4000-8000-000000000001'
 ),
 'A reabertura gera evento de histórico com estados e actor correctos'
);

-- A global administrator may reply to another user's ticket, but that is not a requester reply.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','d6200000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"d6200000-0000-4000-8000-000000000003","role":"authenticated"}',true);
SELECT lives_ok(
 $q$INSERT INTO public.fkt_support_messages(ticket_id,author_id,body)
    VALUES ('d6300000-0000-4000-8000-000000000002',
            'd6200000-0000-4000-8000-000000000003','Resposta do Administrador Global')$q$,
 'O Administrador Global consegue responder ao pedido de outro utilizador'
);
RESET ROLE;

SELECT is(
 (SELECT status FROM public.fkt_support_tickets
  WHERE id='d6300000-0000-4000-8000-000000000002'),
 'resolved',
 'A resposta do Administrador Global não reabre o pedido do requerente'
);

-- A requester cannot reply to another user's ticket.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','d6200000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"d6200000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT throws_ok(
 $q$INSERT INTO public.fkt_support_messages(ticket_id,author_id,body)
    VALUES ('d6300000-0000-4000-8000-000000000002',
            'd6200000-0000-4000-8000-000000000001','Tentativa de acesso cruzado')$q$,
 '42501',NULL,
 'O requerente não consegue responder ao pedido de outro utilizador'
);

-- Quarantine: authenticated clients cannot upload directly. Seed a clean legacy fixture as service_role to test reads.
SELECT throws_ok(
 $q$INSERT INTO storage.objects(bucket_id,name)
    VALUES ('fkt-support-attachments',
            'd6200000-0000-4000-8000-000000000001/d6300000-0000-4000-8000-000000000001/valid.pdf')$q$,
 '42501',NULL,
 'O upload directo para o bucket final é bloqueado pela quarentena'
);
SET LOCAL ROLE service_role;
INSERT INTO storage.objects(bucket_id,name)
VALUES ('fkt-support-attachments',
        'd6200000-0000-4000-8000-000000000001/d6300000-0000-4000-8000-000000000001/valid.pdf');
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','d6200000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"d6200000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT throws_ok(
 $q$INSERT INTO storage.objects(bucket_id,name)
    VALUES ('fkt-support-attachments',
            'd6200000-0000-4000-8000-000000000001/d6300000-0000-4000-8000-000000000002/foreign.pdf')$q$,
 '42501',NULL,
 'O upload para o pedido de outro utilizador é bloqueado'
);
SELECT throws_ok(
 $q$INSERT INTO storage.objects(bucket_id,name)
    VALUES ('fkt-support-attachments',
            'd6200000-0000-4000-8000-000000000001/d6399999-0000-4000-8000-000000000099/missing.pdf')$q$,
 '42501',NULL,
 'O upload para um identificador de pedido inexistente é bloqueado'
);
RESET ROLE;

-- A removed Global Admin must lose fresh Storage reads immediately.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','d6200000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"d6200000-0000-4000-8000-000000000003","role":"authenticated"}',true);
SELECT is(
 (SELECT count(*)::integer FROM storage.objects
  WHERE bucket_id='fkt-support-attachments'
    AND name='d6200000-0000-4000-8000-000000000001/d6300000-0000-4000-8000-000000000001/valid.pdf'),
 1,
 'O Administrador Global actual consegue ler anexos de suporte'
);
RESET ROLE;
-- Simulate the documented DBA break-glass replacement of the singleton identity.
ALTER TABLE public.fkt_global_admins DISABLE TRIGGER protect_fkt_global_admin_singleton;
UPDATE public.fkt_global_admins
SET user_id='d6200000-0000-4000-8000-000000000002'
WHERE user_id='d6200000-0000-4000-8000-000000000003';
ALTER TABLE public.fkt_global_admins ENABLE TRIGGER protect_fkt_global_admin_singleton;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','d6200000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"d6200000-0000-4000-8000-000000000003","role":"authenticated"}',true);
SELECT is(
 (SELECT count(*)::integer FROM storage.objects
  WHERE bucket_id='fkt-support-attachments'
    AND name='d6200000-0000-4000-8000-000000000001/d6300000-0000-4000-8000-000000000001/valid.pdf'),
 0,
 'Depois da substituição da identidade, o antigo Administrador Global perde novas leituras Storage'
);
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;

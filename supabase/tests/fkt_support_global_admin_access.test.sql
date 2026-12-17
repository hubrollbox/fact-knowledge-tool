-- Verify that only the Global Admin can manage support content and tickets.
-- Run with: supabase test db --local. All fixtures are rolled back.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at,email_confirmed_at)
VALUES
 ('d6400000-0000-4000-8000-000000000001','authenticated','authenticated','support-rls-user-a@example.test','{}'::jsonb,now(),now(),now()),
 ('d6400000-0000-4000-8000-000000000002','authenticated','authenticated','support-rls-user-b@example.test','{}'::jsonb,now(),now(),now()),
 ('d6400000-0000-4000-8000-000000000003','authenticated','authenticated','support-rls-global-admin@example.test','{}'::jsonb,now(),now(),now());

UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE 'support-rls-%@example.test');

INSERT INTO public.fkt_global_admins(user_id,created_by,note)
VALUES ('d6400000-0000-4000-8000-000000000003',
        'd6400000-0000-4000-8000-000000000003',
        'Fixture pgTAP permissões de suporte');

INSERT INTO public.fkt_support_faq
 (id,module,category,question,answer,is_published,created_by)
VALUES
 ('d6410000-0000-4000-8000-000000000001','core','Conta','FAQ pública de teste','Resposta pública',true,'d6400000-0000-4000-8000-000000000003'),
 ('d6410000-0000-4000-8000-000000000002','core','Conta','FAQ privada de teste','Resposta em rascunho',false,'d6400000-0000-4000-8000-000000000003');

INSERT INTO public.fkt_support_tickets
 (id,created_by,module,category,subject,description,status)
VALUES
 ('d6420000-0000-4000-8000-000000000001','d6400000-0000-4000-8000-000000000001','core','Dúvida','Pedido do utilizador A','Descrição A','open'),
 ('d6420000-0000-4000-8000-000000000002','d6400000-0000-4000-8000-000000000002','core','Dúvida','Pedido do utilizador B','Descrição B','resolved');

SELECT plan(8);

-- Ordinary users see published FAQ and only their own tickets.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','d6400000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"d6400000-0000-4000-8000-000000000001","role":"authenticated"}',true);

SELECT is(
 (SELECT count(*)::integer FROM public.fkt_support_faq WHERE id='d6410000-0000-4000-8000-000000000002'),
 0,
 'Um utilizador comum não consulta FAQ em rascunho'
);
SELECT is(
 (SELECT count(*)::integer FROM public.fkt_support_tickets),
 1,
 'Um utilizador comum só consulta os próprios pedidos'
);
SELECT throws_ok(
 $q$INSERT INTO public.fkt_support_faq(module,category,question,answer,is_published,created_by)
    VALUES ('core','Conta','FAQ não autorizada','Conteúdo',false,'d6400000-0000-4000-8000-000000000001')$q$,
 '42501',NULL,
 'Um utilizador comum não pode criar nem gerir FAQ'
);

-- RLS filters an UPDATE to another user's ticket to zero rows.
UPDATE public.fkt_support_tickets
SET status = 'open'
WHERE id = 'd6420000-0000-4000-8000-000000000002';
RESET ROLE;
SELECT is(
 (SELECT status FROM public.fkt_support_tickets WHERE id='d6420000-0000-4000-8000-000000000002'),
 'resolved',
 'Um utilizador comum não altera o estado do pedido de outra pessoa'
);

-- Global Admin can read drafts and all tickets, and perform management operations.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','d6400000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"d6400000-0000-4000-8000-000000000003","role":"authenticated"}',true);
SELECT is(
 (SELECT count(*)::integer FROM public.fkt_support_faq
  WHERE id IN ('d6410000-0000-4000-8000-000000000001','d6410000-0000-4000-8000-000000000002')),
 2,
 'O Administrador Global consulta as FAQ de teste, incluindo rascunhos'
);
SELECT is(
 (SELECT count(*)::integer FROM public.fkt_support_tickets),
 2,
 'O Administrador Global consulta pedidos de todos os utilizadores'
);
SELECT lives_ok(
 $q$INSERT INTO public.fkt_support_faq(module,category,question,answer,is_published,created_by)
    VALUES ('core','Conta','FAQ criada pelo administrador','Conteúdo',false,'d6400000-0000-4000-8000-000000000003')$q$,
 'O Administrador Global pode criar FAQ'
);
SELECT lives_ok(
 $q$UPDATE public.fkt_support_tickets SET status='in_progress'
    WHERE id='d6420000-0000-4000-8000-000000000002'$q$,
 'O Administrador Global pode actualizar o estado de qualquer pedido'
);

SELECT * FROM finish();
ROLLBACK;

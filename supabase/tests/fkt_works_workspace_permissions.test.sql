-- FKT Works: workspace permission matrix and tenant isolation.
-- Fixtures are rolled back; this test never touches production records.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a7100000-0000-4000-8000-000000000001','authenticated','authenticated','works-owner@example.test','{}'::jsonb,now(),now()),
 ('a7100000-0000-4000-8000-000000000002','authenticated','authenticated','works-editor-b@example.test','{}'::jsonb,now(),now()),
 ('a7100000-0000-4000-8000-000000000003','authenticated','authenticated','works-editor@example.test','{}'::jsonb,now(),now()),
 ('a7100000-0000-4000-8000-000000000004','authenticated','authenticated','works-viewer@example.test','{}'::jsonb,now(),now()),
 ('a7100000-0000-4000-8000-000000000005','authenticated','authenticated','works-outsider@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES
 ('b7100000-0000-4000-8000-000000000001','a7100000-0000-4000-8000-000000000001','obras','Works permissions A'),
 ('b7100000-0000-4000-8000-000000000002','a7100000-0000-4000-8000-000000000005','obras','Works permissions B');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES ('b7100000-0000-4000-8000-000000000001','obras',true,'a7100000-0000-4000-8000-000000000001');

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES
 ('b7100000-0000-4000-8000-000000000001','a7100000-0000-4000-8000-000000000002','editor'),
 ('b7100000-0000-4000-8000-000000000001','a7100000-0000-4000-8000-000000000003','editor'),
 ('b7100000-0000-4000-8000-000000000001','a7100000-0000-4000-8000-000000000004','viewer');

INSERT INTO public.obras (id,workspace_id,nome)
VALUES
 ('c7100000-0000-4000-8000-000000000001','b7100000-0000-4000-8000-000000000001','Obra privada A'),
 ('c7100000-0000-4000-8000-000000000002','b7100000-0000-4000-8000-000000000002','Obra privada B');

SELECT plan(13);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $test$INSERT INTO public.obras (id,workspace_id,nome)
 VALUES ('c7100000-0000-4000-8000-000000000011','b7100000-0000-4000-8000-000000000001','Obra criada pelo owner')$test$,
 'Owner pode criar obras no seu workspace'
);

SELECT throws_ok(
 $test$INSERT INTO public.workspace_members (workspace_id,user_id,role)
 VALUES ('b7100000-0000-4000-8000-000000000001','a7100000-0000-4000-8000-000000000005','admin')$test$,
 '23514', NULL,
 'Owner não pode criar memberships com o papel legado admin'
);

SELECT throws_ok(
 $test$INSERT INTO public.workspace_members (workspace_id,user_id,role)
 VALUES ('b7100000-0000-4000-8000-000000000001','a7100000-0000-4000-8000-000000000005','owner')$test$,
 'P0001', 'O papel Owner pertence exclusivamente ao titular do workspace',
 'Owner não pode atribuir a titularidade do workspace a outro utilizador'
);

SELECT throws_ok(
 $test$DELETE FROM public.workspace_members
 WHERE workspace_id='b7100000-0000-4000-8000-000000000001'
   AND user_id='a7100000-0000-4000-8000-000000000001'$test$,
 'P0001', 'A membership Owner só pode terminar com a transferência ou eliminação do workspace',
 'Owner não pode apagar a sua própria membership estrutural'
);

SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000002',true);
SELECT lives_ok(
 $test$INSERT INTO public.obras (id,workspace_id,nome)
 VALUES ('c7100000-0000-4000-8000-000000000012','b7100000-0000-4000-8000-000000000001','Obra criada pelo segundo editor')$test$,
 'Editor pode criar obras no workspace onde é membro'
);

SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000003',true);
SELECT lives_ok(
 $test$INSERT INTO public.obras (id,workspace_id,nome)
 VALUES ('c7100000-0000-4000-8000-000000000013','b7100000-0000-4000-8000-000000000001','Obra criada pelo editor')$test$,
 'Editor pode criar obras no workspace onde é membro'
);

SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000004',true);
SELECT is(
 (SELECT count(*)::integer FROM public.obras WHERE workspace_id='b7100000-0000-4000-8000-000000000001'),
 4,
 'Viewer pode consultar obras do seu workspace'
);
SELECT throws_ok(
 $test$INSERT INTO public.obras (workspace_id,nome)
 VALUES ('b7100000-0000-4000-8000-000000000001','Obra indevida do viewer')$test$,
 '42501',
 NULL,
 'Viewer não pode criar obras'
);
SELECT lives_ok(
 $test$UPDATE public.obras SET nome='Alteração indevida do viewer'
 WHERE id='c7100000-0000-4000-8000-000000000001'$test$,
 'Viewer não consegue alterar obras por RLS'
);
SELECT is(
 (SELECT nome FROM public.obras WHERE id='c7100000-0000-4000-8000-000000000001'),
 'Obra privada A',
 'A tentativa do viewer não altera o registo'
);

SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000005',true);
SELECT is(
 (SELECT count(*)::integer FROM public.obras WHERE workspace_id='b7100000-0000-4000-8000-000000000001'),
 0,
 'Utilizador de outro workspace não consegue consultar obras alheias'
);

SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000001',true);
SELECT throws_ok(
 $test$INSERT INTO public.obras (workspace_id,nome)
 VALUES ('b7100000-0000-4000-8000-000000000002','Obra no workspace alheio')$test$,
 '42501',
 NULL,
 'Owner não pode criar registos noutro workspace'
);


-- Removing an Editor membership must revoke Works read access immediately.
RESET ROLE;
DELETE FROM public.workspace_members
WHERE workspace_id='b7100000-0000-4000-8000-000000000001'
  AND user_id='a7100000-0000-4000-8000-000000000003';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7100000-0000-4000-8000-000000000003',true);
SELECT ok(
  NOT private.obras_can_read('b7100000-0000-4000-8000-000000000001'::uuid)
  AND (SELECT count(*) FROM public.obras WHERE workspace_id='b7100000-0000-4000-8000-000000000001') = 0,
  'Depois de removida a membership, o antigo Editor perde leitura Works'
);

SELECT * FROM finish();
ROLLBACK;

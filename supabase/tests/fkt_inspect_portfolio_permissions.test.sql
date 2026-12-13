-- FKT Inspect Phase 3: portfolio grants, RLS and tenant isolation.
-- Run with: supabase test db --local

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(24);

SELECT ok(
  (SELECT bool_and(relrowsecurity) FROM pg_class
   WHERE oid IN (
     'public.inspect_organisations'::regclass,
     'public.inspect_parties'::regclass,
     'public.inspect_clients'::regclass,
     'public.inspect_establishments'::regclass,
     'public.inspect_client_establishments'::regclass
   )),
  'RLS activa nas cinco tabelas Inspect'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public'
      AND tablename IN ('inspect_organisations','inspect_parties','inspect_clients','inspect_establishments','inspect_client_establishments')
      AND cmd='DELETE'
  ),
  'Nenhuma tabela Inspect tem policy DELETE'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM unnest(ARRAY[
      'inspect_organisations','inspect_parties','inspect_clients','inspect_establishments','inspect_client_establishments'
    ]) AS t(name)
    WHERE has_table_privilege('anon', format('public.%I', name), 'SELECT')
       OR has_table_privilege('anon', format('public.%I', name), 'INSERT')
       OR has_table_privilege('anon', format('public.%I', name), 'UPDATE')
       OR has_table_privilege('anon', format('public.%I', name), 'DELETE')
  ),
  'anon não tem privilégios nas tabelas Inspect'
);

SELECT ok(
  NOT has_table_privilege('authenticated','public.inspect_clients','DELETE')
  AND NOT has_table_privilege('authenticated','public.inspect_organisations','DELETE')
  AND NOT has_table_privilege('authenticated','public.inspect_client_establishments','DELETE'),
  'authenticated não tem privilégios DELETE'
);

SELECT ok(
  NOT has_column_privilege('authenticated','public.inspect_organisations','workspace_id','UPDATE')
  AND NOT has_column_privilege('authenticated','public.inspect_clients','inspect_organisation_id','UPDATE')
  AND NOT has_column_privilege('authenticated','public.inspect_establishments','operator_verified_at','UPDATE')
  AND NOT has_column_privilege('authenticated','public.inspect_client_establishments','valid_from','UPDATE'),
  'Colunas de tenant, verificação e início temporal não são editáveis'
);

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a6300000-0000-4000-8000-000000000001','authenticated','authenticated','inspect-p3-owner-a@example.test','{}'::jsonb,now(),now()),
 ('a6300000-0000-4000-8000-000000000002','authenticated','authenticated','inspect-p3-owner-b@example.test','{}'::jsonb,now(),now()),
 ('a6300000-0000-4000-8000-000000000003','authenticated','authenticated','inspect-p3-editor-b@example.test','{}'::jsonb,now(),now()),
 ('a6300000-0000-4000-8000-000000000004','authenticated','authenticated','inspect-p3-editor@example.test','{}'::jsonb,now(),now()),
 ('a6300000-0000-4000-8000-000000000005','authenticated','authenticated','inspect-p3-viewer@example.test','{}'::jsonb,now(),now()),
 ('a6300000-0000-4000-8000-000000000006','authenticated','authenticated','inspect-p3-multi@example.test','{}'::jsonb,now(),now()),
 ('a6300000-0000-4000-8000-000000000007','authenticated','authenticated','inspect-p3-legacy-admin@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES
 ('b6300000-0000-4000-8000-000000000001','a6300000-0000-4000-8000-000000000001','inspect','Inspect P3 A'),
 ('b6300000-0000-4000-8000-000000000002','a6300000-0000-4000-8000-000000000002','inspect','Inspect P3 B');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active)
VALUES ('b6300000-0000-4000-8000-000000000001','inspect',true),
('b6300000-0000-4000-8000-000000000002','inspect',true);

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES
 ('b6300000-0000-4000-8000-000000000001','a6300000-0000-4000-8000-000000000003','editor'),
 ('b6300000-0000-4000-8000-000000000001','a6300000-0000-4000-8000-000000000004','editor'),
 ('b6300000-0000-4000-8000-000000000001','a6300000-0000-4000-8000-000000000005','viewer'),
 ('b6300000-0000-4000-8000-000000000001','a6300000-0000-4000-8000-000000000006','editor'),
 ('b6300000-0000-4000-8000-000000000001','a6300000-0000-4000-8000-000000000007','editor'),
 ('b6300000-0000-4000-8000-000000000002','a6300000-0000-4000-8000-000000000006','viewer');

-- Owner A creates the Inspect organisation through the API role.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a6300000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $test$INSERT INTO public.inspect_organisations (workspace_id,organisation_type,display_name)
   VALUES ('b6300000-0000-4000-8000-000000000001','consultant','Organização A')$test$,
 'Owner cria a organização Inspect do seu workspace'
);

-- Owner B creates its organisation, then a client, proving separate tenant data.
SELECT set_config('request.jwt.claim.sub','a6300000-0000-4000-8000-000000000002',true);
SELECT lives_ok(
 $test$INSERT INTO public.inspect_organisations (workspace_id,organisation_type,display_name)
   VALUES ('b6300000-0000-4000-8000-000000000002','operator','Organização B')$test$,
 'Owner B cria a sua organização'
);
SELECT lives_ok(
 $test$INSERT INTO public.inspect_clients (inspect_organisation_id,display_name)
   VALUES ((SELECT id FROM public.inspect_organisations WHERE display_name='Organização B'),'Cliente B')$test$,
 'Owner B cria cliente no seu tenant'
);

-- Capture tenant A's opaque identifier as the privileged test harness so the
-- cross-tenant INSERT reaches the RLS check instead of failing on a NULL FK.
RESET ROLE;
SELECT set_config(
  'test.inspect_org_a',
  (SELECT id::text FROM public.inspect_organisations WHERE display_name='Organização A'),
  true
);
SET LOCAL ROLE authenticated;

-- Editor A can read and create portfolio records.
SELECT set_config('request.jwt.claim.sub','a6300000-0000-4000-8000-000000000003',true);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_organisations WHERE display_name='Organização A'),
 1,
 'Editor A lê a organização a que pertence'
);
SELECT lives_ok(
 $test$INSERT INTO public.inspect_clients (inspect_organisation_id,display_name,external_reference)
   VALUES ((SELECT id FROM public.inspect_organisations WHERE display_name='Organização A'),'Cliente A','A-001')$test$,
 'Editor cria cliente na sua organização'
);

-- Editor can update permitted business fields.
SELECT set_config('request.jwt.claim.sub','a6300000-0000-4000-8000-000000000004',true);
UPDATE public.inspect_clients SET display_name='Cliente A editado'
WHERE external_reference='A-001';
SELECT is(
 (SELECT display_name FROM public.inspect_clients WHERE external_reference='A-001'),
 'Cliente A editado',
 'Editor actualiza campos de negócio permitidos'
);

-- Viewer reads but cannot write.
SELECT set_config('request.jwt.claim.sub','a6300000-0000-4000-8000-000000000005',true);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_clients WHERE external_reference='A-001'),
 1,
 'Viewer consulta os clientes da organização'
);
WITH changed AS (
 UPDATE public.inspect_clients SET display_name='Alteração indevida'
 WHERE external_reference='A-001'
 RETURNING id
)
SELECT is((SELECT count(*)::integer FROM changed),0,'Viewer não consegue alterar clientes');
SELECT throws_ok(
 $test$INSERT INTO public.inspect_clients (inspect_organisation_id,display_name)
   VALUES ((SELECT id FROM public.inspect_organisations WHERE display_name='Organização A'),'Cliente proibido')$test$,
 '42501', NULL,
 'Viewer não consegue criar clientes'
);

-- Cross-tenant user cannot read or write tenant A.
SELECT set_config('request.jwt.claim.sub','a6300000-0000-4000-8000-000000000002',true);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_clients WHERE external_reference='A-001'),
 0,
 'Owner B não lê dados do tenant A'
);
SELECT throws_ok(
 $test$INSERT INTO public.inspect_clients (inspect_organisation_id,display_name)
   VALUES (current_setting('test.inspect_org_a')::uuid,'Intrusão')$test$,
 '42501', NULL,
 'Owner B não escreve no tenant A'
);

-- A user with memberships in A and B resolves each workspace independently.
SELECT set_config('request.jwt.claim.sub','a6300000-0000-4000-8000-000000000006',true);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_clients
  WHERE external_reference='A-001' OR display_name='Cliente B'),
 2,
 'Utilizador com memberships em dois workspaces lê apenas os dois tenants autorizados'
);
UPDATE public.inspect_clients SET display_name='Cliente A multi edit'
WHERE external_reference='A-001';
WITH changed AS (
 UPDATE public.inspect_clients SET display_name='Cliente B multi edit'
 WHERE display_name='Cliente B'
 RETURNING id
)
SELECT is((SELECT count(*)::integer FROM changed),0,'O papel viewer no workspace B não permite escrita nesse tenant');

-- Editor is not allowed to manage Core memberships.
SELECT throws_ok(
 $test$INSERT INTO public.workspace_members (workspace_id,user_id,role)
   VALUES ('b6300000-0000-4000-8000-000000000001','a6300000-0000-4000-8000-000000000002','viewer')$test$,
 '42501', NULL,
 'Editor Inspect não gere memberships Core'
);

-- The relation history can only be ended through valid_until.
SELECT set_config('request.jwt.claim.sub','a6300000-0000-4000-8000-000000000004',true);
SELECT lives_ok(
 $test$INSERT INTO public.inspect_establishments (inspect_organisation_id,display_name)
   VALUES ((SELECT id FROM public.inspect_organisations WHERE display_name='Organização A'),'Estabelecimento A')$test$,
 'Editor cria estabelecimento'
);
SELECT lives_ok(
 $test$INSERT INTO public.inspect_client_establishments (inspect_organisation_id,client_id,establishment_id)
   VALUES (
     (SELECT id FROM public.inspect_organisations WHERE display_name='Organização A'),
     (SELECT id FROM public.inspect_clients WHERE external_reference='A-001'),
     (SELECT id FROM public.inspect_establishments WHERE display_name='Estabelecimento A')
   )$test$,
 'Editor cria relação cliente-estabelecimento'
);

-- Simulate the production legacy case: a user has an active Inspect Manager
-- assignment, then its Core membership is retained as legacy `admin`.
SELECT set_config('request.jwt.claim.sub','a6300000-0000-4000-8000-000000000001',true);
INSERT INTO public.inspect_establishment_memberships (
  inspect_organisation_id, establishment_id, user_id, role
)
VALUES (
  (SELECT id FROM public.inspect_organisations WHERE display_name='Organização A'),
  (SELECT id FROM public.inspect_establishments WHERE display_name='Estabelecimento A'),
  'a6300000-0000-4000-8000-000000000007',
  'manager'
);
RESET ROLE;
ALTER TABLE public.workspace_members DROP CONSTRAINT workspace_members_role_check;
ALTER TABLE public.workspace_members DISABLE TRIGGER enforce_workspace_member_role_model;
UPDATE public.workspace_members SET role='admin'
WHERE workspace_id='b6300000-0000-4000-8000-000000000001'
  AND user_id='a6300000-0000-4000-8000-000000000007';
ALTER TABLE public.workspace_members
  ADD CONSTRAINT workspace_members_role_check
  CHECK (role IN ('owner', 'editor', 'viewer')) NOT VALID;
ALTER TABLE public.workspace_members ENABLE TRIGGER enforce_workspace_member_role_model;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a6300000-0000-4000-8000-000000000007',true);
SELECT ok(
  NOT private.inspect_has_active_establishment_role(
    (SELECT id FROM public.inspect_organisations WHERE display_name='Organização A'),
    (SELECT id FROM public.inspect_establishments WHERE display_name='Estabelecimento A'),
    ARRAY['manager']::text[]
  ),
  'Uma atribuição Inspect Manager activa não concede acesso quando o papel Core é admin legado'
);
SELECT ok(
  NOT private.inspect_can_read_establishment_history(
    (SELECT id FROM public.inspect_organisations WHERE display_name='Organização A'),
    (SELECT id FROM public.inspect_establishments WHERE display_name='Estabelecimento A')
  ),
  'Uma atribuição Inspect Manager legada não permite consultar o histórico do estabelecimento'
);
SELECT ok(
  NOT private.inspect_can_manage_establishment_membership(
    (SELECT id FROM public.inspect_organisations WHERE display_name='Organização A'),
    (SELECT id FROM public.inspect_establishments WHERE display_name='Estabelecimento A'),
    'a6300000-0000-4000-8000-000000000001'::uuid,
    'staff',
    'grant'
  ),
  'Uma membership Core admin legada não permite atribuir papéis Inspect'
);
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;

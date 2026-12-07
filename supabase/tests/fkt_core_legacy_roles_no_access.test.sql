-- Core authorization: legacy admin/forged-owner rows remain stored but grant no access.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a7200000-0000-4000-8000-000000000001','authenticated','authenticated','core-owner@example.test','{}'::jsonb,now(),now()),
 ('a7200000-0000-4000-8000-000000000002','authenticated','authenticated','core-legacy-admin@example.test','{}'::jsonb,now(),now()),
 ('a7200000-0000-4000-8000-000000000003','authenticated','authenticated','core-forged-owner@example.test','{}'::jsonb,now(),now()),
 ('a7200000-0000-4000-8000-000000000004','authenticated','authenticated','core-editor@example.test','{}'::jsonb,now(),now()),
 ('a7200000-0000-4000-8000-000000000005','authenticated','authenticated','core-viewer@example.test','{}'::jsonb,now(),now());

CREATE TEMP TABLE fkt_core_role_test_ids (global_admin_id uuid);
GRANT SELECT ON pg_temp.fkt_core_role_test_ids TO authenticated;


DO $$
DECLARE
  v_global_admin_id uuid;
BEGIN
  SELECT user_id INTO v_global_admin_id FROM public.fkt_global_admins LIMIT 1;
  IF v_global_admin_id IS NULL THEN
    INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
    VALUES ('a7200000-0000-4000-8000-000000000006','authenticated','authenticated','core-global-admin@example.test','{}'::jsonb,now(),now())
    ON CONFLICT (id) DO NOTHING;
    INSERT INTO public.fkt_global_admins (user_id)
    VALUES ('a7200000-0000-4000-8000-000000000006')
    ON CONFLICT DO NOTHING;
    v_global_admin_id := 'a7200000-0000-4000-8000-000000000006';
  END IF;
  INSERT INTO pg_temp.fkt_core_role_test_ids VALUES (v_global_admin_id);
END $$;

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('b7200000-0000-4000-8000-000000000001','a7200000-0000-4000-8000-000000000001','obras','Core legacy role boundary');

ALTER TABLE public.workspace_members DROP CONSTRAINT IF EXISTS workspace_members_role_check;
ALTER TABLE public.workspace_members DISABLE TRIGGER enforce_workspace_member_role_model;

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES
 ('b7200000-0000-4000-8000-000000000001','a7200000-0000-4000-8000-000000000002','admin'),
 ('b7200000-0000-4000-8000-000000000001','a7200000-0000-4000-8000-000000000003','owner'),
 ('b7200000-0000-4000-8000-000000000001','a7200000-0000-4000-8000-000000000004','editor'),
 ('b7200000-0000-4000-8000-000000000001','a7200000-0000-4000-8000-000000000005','viewer');

INSERT INTO public.workspace_members (workspace_id,user_id,role)
SELECT 'b7200000-0000-4000-8000-000000000001', global_admin_id, 'editor'
FROM pg_temp.fkt_core_role_test_ids;

ALTER TABLE public.workspace_members ENABLE TRIGGER enforce_workspace_member_role_model;
ALTER TABLE public.workspace_members
  ADD CONSTRAINT workspace_members_role_check
  CHECK (role IN ('owner', 'editor', 'viewer')) NOT VALID;

SELECT plan(31);

SAVEPOINT dba_legacy_membership_recovery;
SELECT lives_ok(
  $test$DELETE FROM public.workspace_members
    WHERE workspace_id='b7200000-0000-4000-8000-000000000001'
      AND user_id='a7200000-0000-4000-8000-000000000002'$test$,
  'DBA can perform controlled legacy membership recovery'
);
ROLLBACK TO SAVEPOINT dba_legacy_membership_recovery;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.role','authenticated',true);

SELECT set_config('request.jwt.claim.sub','a7200000-0000-4000-8000-000000000002',true);
SELECT is(private.workspace_role_for_current_user('b7200000-0000-4000-8000-000000000001'), NULL::text,
  'Legacy Core admin resolves to no role');
SELECT ok(NOT private.workspace_can_read('b7200000-0000-4000-8000-000000000001'),
  'Legacy Core admin cannot read workspace data');
SELECT ok(NOT private.workspace_can_write('b7200000-0000-4000-8000-000000000001'),
  'Legacy Core admin cannot write workspace data');
SELECT is(public.workspace_role_for_user('b7200000-0000-4000-8000-000000000001','a7200000-0000-4000-8000-000000000002'), NULL::text,
  'Public role resolver also denies legacy admin');

SELECT set_config('request.jwt.claim.sub','a7200000-0000-4000-8000-000000000003',true);
SELECT is(private.workspace_role_for_current_user('b7200000-0000-4000-8000-000000000001'), NULL::text,
  'Forged Owner membership does not create an Owner');
SELECT ok(NOT private.workspace_can_read('b7200000-0000-4000-8000-000000000001'),
  'Forged Owner membership cannot read workspace data');
SELECT ok(NOT private.workspace_can_write('b7200000-0000-4000-8000-000000000001'),
  'Forged Owner membership cannot write workspace data');

SELECT set_config('request.jwt.claim.sub',(SELECT global_admin_id::text FROM pg_temp.fkt_core_role_test_ids),true);
SELECT is(private.workspace_role_for_current_user('b7200000-0000-4000-8000-000000000001'), NULL::text,
  'Global Administrator membership never grants a Core role');
SELECT ok(NOT private.workspace_can_read('b7200000-0000-4000-8000-000000000001'),
  'Global Administrator cannot read customer workspace data');
SELECT ok(NOT private.workspace_can_write('b7200000-0000-4000-8000-000000000001'),
  'Global Administrator cannot write customer workspace data');

SELECT set_config('request.jwt.claim.sub','a7200000-0000-4000-8000-000000000001',true);
SELECT is(private.workspace_role_for_current_user('b7200000-0000-4000-8000-000000000001'), 'owner',
  'Owner is derived from workspaces.user_id');
SELECT set_config('request.jwt.claim.sub','a7200000-0000-4000-8000-000000000004',true);
SELECT is(public.workspace_role_for_user('b7200000-0000-4000-8000-000000000001','a7200000-0000-4000-8000-000000000004'), 'editor',
  'Valid Editor can resolve only their own role');
SELECT set_config('request.jwt.claim.sub','a7200000-0000-4000-8000-000000000005',true);
SELECT is(public.workspace_role_for_user('b7200000-0000-4000-8000-000000000001','a7200000-0000-4000-8000-000000000005'), 'viewer',
  'Valid Viewer can resolve only their own role');

SELECT set_config('request.jwt.claim.sub','a7200000-0000-4000-8000-000000000001',true);
SELECT is(public.workspace_role_for_user('b7200000-0000-4000-8000-000000000001','a7200000-0000-4000-8000-000000000004'), NULL::text,
  'Public role resolver cannot inspect another user');
SELECT ok(public.workspace_is_owner('b7200000-0000-4000-8000-000000000001','a7200000-0000-4000-8000-000000000001'),
  'Owner check is derived from the workspace subscriber');
SELECT ok(public.workspace_can_manage_members('b7200000-0000-4000-8000-000000000001','a7200000-0000-4000-8000-000000000001'),
  'Only the actual workspace Owner can manage Core members');
SELECT is(public.workspace_owner_id('b7200000-0000-4000-8000-000000000001'), 'a7200000-0000-4000-8000-000000000001'::uuid,
  'Valid workspace member can resolve the Owner id');
SELECT is((SELECT count(*)::integer FROM public.list_workspace_core_members('b7200000-0000-4000-8000-000000000001')), 3,
  'Owner can list all and only valid Core members');

SELECT set_config('request.jwt.claim.sub','a7200000-0000-4000-8000-000000000004',true);
SELECT is((SELECT count(*)::integer FROM public.list_workspace_core_members('b7200000-0000-4000-8000-000000000001')), 2,
  'Editor sees only their own membership and the Owner');

SELECT set_config('request.jwt.claim.sub',(SELECT global_admin_id::text FROM pg_temp.fkt_core_role_test_ids),true);
SELECT ok(NOT public.workspace_is_owner('b7200000-0000-4000-8000-000000000001',(SELECT global_admin_id FROM pg_temp.fkt_core_role_test_ids)),
  'Global Administrator is never a workspace Owner');
SELECT ok(NOT public.workspace_can_manage_members('b7200000-0000-4000-8000-000000000001',(SELECT global_admin_id FROM pg_temp.fkt_core_role_test_ids)),
  'Global Administrator cannot manage customer workspace members');
SELECT is(public.workspace_owner_id('b7200000-0000-4000-8000-000000000001'), NULL::uuid,
  'Global Administrator cannot resolve a customer workspace Owner id');
SELECT throws_ok(
  $test$SELECT * FROM public.list_workspace_core_members('b7200000-0000-4000-8000-000000000001')$test$,
  '42501', 'Sem acesso ao workspace',
  'Global Administrator cannot enumerate workspace members'
);

SELECT set_config('request.jwt.claim.sub','a7200000-0000-4000-8000-000000000001',true);

SELECT throws_ok(
  $test$DELETE FROM public.workspace_members
    WHERE workspace_id='b7200000-0000-4000-8000-000000000001'
      AND user_id='a7200000-0000-4000-8000-000000000002'$test$,
  'P0001', 'Membership legada preservada; a remoção exige procedimento DBA',
  'Owner cannot delete a legacy admin membership'
);
SELECT throws_ok(
  $test$UPDATE public.workspace_members SET role='viewer'
    WHERE workspace_id='b7200000-0000-4000-8000-000000000001'
      AND user_id='a7200000-0000-4000-8000-000000000002'$test$,
  'P0001', 'Membership legada preservada; a alteração exige procedimento DBA',
  'Owner cannot rewrite a legacy admin membership'
);
SELECT throws_ok(
  $test$DELETE FROM public.workspace_members
    WHERE workspace_id='b7200000-0000-4000-8000-000000000001'
      AND user_id='a7200000-0000-4000-8000-000000000003'$test$,
  'P0001', 'Membership legada preservada; a remoção exige procedimento DBA',
  'Owner cannot delete a forged Owner membership'
);
SELECT throws_ok(
  $test$DELETE FROM public.workspace_members
    WHERE workspace_id='b7200000-0000-4000-8000-000000000001'
      AND user_id=(SELECT global_admin_id FROM pg_temp.fkt_core_role_test_ids)$test$,
  'P0001', 'Membership legada preservada; a remoção exige procedimento DBA',
  'Owner cannot delete a Global Administrator legacy membership'
);

SELECT throws_ok(
  $test$INSERT INTO public.workspace_members (workspace_id,user_id,role)
    VALUES ('b7200000-0000-4000-8000-000000000001','a7200000-0000-4000-8000-000000000002','admin')$test$,
  '23514', NULL,
  'New admin memberships remain prohibited'
);
SELECT throws_ok(
  $test$INSERT INTO public.workspace_members (workspace_id,user_id,role)
    SELECT 'b7200000-0000-4000-8000-000000000001', global_admin_id, 'editor'
    FROM pg_temp.fkt_core_role_test_ids$test$,
  'P0001', 'O Administrador Global não pode receber novas memberships de workspace',
  'Global Administrator cannot receive a new workspace membership'
);
SELECT throws_ok(
  $test$INSERT INTO public.workspace_members (workspace_id,user_id,role)
    VALUES ('b7200000-0000-4000-8000-000000000001','a7200000-0000-4000-8000-000000000003','owner')$test$,
  'P0001', 'O papel Owner pertence exclusivamente ao titular do workspace',
  'A new forged Owner membership is rejected'
);

SELECT * FROM finish();
ROLLBACK;

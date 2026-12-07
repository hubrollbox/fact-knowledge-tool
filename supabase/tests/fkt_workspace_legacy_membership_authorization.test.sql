-- Legacy membership records must not retain authority after the Core role change.
-- The test simulates rows that existed before the new CHECK/trigger migration.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;

INSERT INTO auth.users (id, aud, role, email, created_at, updated_at)
VALUES
  ('f5770000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'legacy-owner@example.test', now(), now()),
  ('f5770000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'legacy-editor@example.test', now(), now()),
  ('f5770000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'legacy-viewer@example.test', now(), now()),
  ('f5770000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'legacy-admin@example.test', now(), now()),
  ('f5770000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'legacy-forged-owner@example.test', now(), now()),
  ('f5770000-0000-4000-8000-000000000006', 'authenticated', 'authenticated', 'managed-editor@example.test', now(), now()),
  ('f5770000-0000-4000-8000-000000000007', 'authenticated', 'authenticated', 'managed-viewer@example.test', now(), now()),
  ('f5770000-0000-4000-8000-000000000008', 'authenticated', 'authenticated', 'unauthorised-member@example.test', now(), now());

INSERT INTO public.workspaces (id, user_id, modulo, name)
VALUES
  ('f5770000-0000-4000-8000-000000000010',
   'f5770000-0000-4000-8000-000000000001',
   'obras', 'Legacy membership authorization'),
  ('f5770000-0000-4000-8000-000000000011',
   'f5770000-0000-4000-8000-000000000004',
   'obras', 'Other workspace');

INSERT INTO public.workspace_members (workspace_id, user_id, role)
VALUES
  ('f5770000-0000-4000-8000-000000000010', 'f5770000-0000-4000-8000-000000000002', 'editor'),
  ('f5770000-0000-4000-8000-000000000010', 'f5770000-0000-4000-8000-000000000003', 'viewer');

-- Recreate two invalid legacy rows as if they predated the new migration.
ALTER TABLE public.workspace_members DROP CONSTRAINT workspace_members_role_check;
ALTER TABLE public.workspace_members DISABLE TRIGGER workspace_members_owner_representation_guard;

INSERT INTO public.workspace_members (workspace_id, user_id, role)
VALUES
  ('f5770000-0000-4000-8000-000000000010', 'f5770000-0000-4000-8000-000000000004', 'admin'),
  ('f5770000-0000-4000-8000-000000000010', 'f5770000-0000-4000-8000-000000000005', 'owner');

ALTER TABLE public.workspace_members ENABLE TRIGGER workspace_members_owner_representation_guard;
ALTER TABLE public.workspace_members
  ADD CONSTRAINT workspace_members_role_check
  CHECK (role IN ('owner', 'editor', 'viewer')) NOT VALID;

SELECT plan(34);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','f5770000-0000-4000-8000-000000000001',true);
SELECT is(private.workspace_role_for_current_user('f5770000-0000-4000-8000-000000000010'::uuid),'owner','Workspace Owner derives from workspaces.user_id');
SELECT ok(private.workspace_can_write('f5770000-0000-4000-8000-000000000010'::uuid),'Owner retains workspace write access');
SELECT is(public.workspace_role_for_user('f5770000-0000-4000-8000-000000000010'::uuid,'f5770000-0000-4000-8000-000000000001'::uuid),'owner','Offline role RPC confirms actual Owner');

SELECT set_config('request.jwt.claim.sub','f5770000-0000-4000-8000-000000000002',true);
SELECT is(private.workspace_role_for_current_user('f5770000-0000-4000-8000-000000000010'::uuid),'editor','Editor membership remains valid');
SELECT ok(private.workspace_can_write('f5770000-0000-4000-8000-000000000010'::uuid),'Editor retains workspace write access');
SELECT is(public.workspace_role_for_user('f5770000-0000-4000-8000-000000000010'::uuid,'f5770000-0000-4000-8000-000000000002'::uuid),'editor','Offline role RPC confirms Editor');

SELECT set_config('request.jwt.claim.sub','f5770000-0000-4000-8000-000000000003',true);
SELECT is(private.workspace_role_for_current_user('f5770000-0000-4000-8000-000000000010'::uuid),'viewer','Viewer membership remains valid');
SELECT ok(private.workspace_can_read('f5770000-0000-4000-8000-000000000010'::uuid),'Viewer retains read access');
SELECT ok(NOT private.workspace_can_write('f5770000-0000-4000-8000-000000000010'::uuid),'Viewer remains read-only');

SELECT set_config('request.jwt.claim.sub','f5770000-0000-4000-8000-000000000004',true);
SELECT ok(private.workspace_role_for_current_user('f5770000-0000-4000-8000-000000000010'::uuid) IS NULL,'Legacy admin membership resolves to no Core role');
SELECT ok(NOT private.workspace_can_read('f5770000-0000-4000-8000-000000000010'::uuid),'Legacy admin receives no workspace read access');
SELECT ok(NOT private.workspace_can_write('f5770000-0000-4000-8000-000000000010'::uuid),'Legacy admin receives no workspace write access');
SELECT ok(public.workspace_role_for_user('f5770000-0000-4000-8000-000000000010'::uuid,'f5770000-0000-4000-8000-000000000004'::uuid) IS NULL,'Offline role RPC rejects legacy admin');

SELECT set_config('request.jwt.claim.sub','f5770000-0000-4000-8000-000000000005',true);
SELECT ok(private.workspace_role_for_current_user('f5770000-0000-4000-8000-000000000010'::uuid) IS NULL,'Forged legacy Owner membership resolves to no Core role');
SELECT ok(NOT private.workspace_can_read('f5770000-0000-4000-8000-000000000010'::uuid),'Forged legacy Owner receives no read access');
SELECT ok(NOT private.workspace_can_write('f5770000-0000-4000-8000-000000000010'::uuid),'Forged legacy Owner receives no write access');
SELECT ok(public.workspace_role_for_user('f5770000-0000-4000-8000-000000000010'::uuid,'f5770000-0000-4000-8000-000000000005'::uuid) IS NULL,'Offline role RPC rejects forged Owner');

-- Only the actual workspace Owner can manage Editor/Viewer memberships.
SELECT set_config('request.jwt.claim.sub','f5770000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
  $q$INSERT INTO public.workspace_members (workspace_id,user_id,role)
     VALUES ('f5770000-0000-4000-8000-000000000010','f5770000-0000-4000-8000-000000000006','editor')$q$,
  'Owner can add an Editor to their workspace'
);
SELECT lives_ok(
  $q$INSERT INTO public.workspace_members (workspace_id,user_id,role)
     VALUES ('f5770000-0000-4000-8000-000000000010','f5770000-0000-4000-8000-000000000007','viewer')$q$,
  'Owner can add a Viewer to their workspace'
);
SELECT throws_ok(
  $q$INSERT INTO public.workspace_members (workspace_id,user_id,role)
     VALUES ('f5770000-0000-4000-8000-000000000010','f5770000-0000-4000-8000-000000000008','admin')$q$,
  '23514',NULL,'Owner cannot create a workspace admin membership'
);
SELECT throws_ok(
  $q$INSERT INTO public.workspace_members (workspace_id,user_id,role)
     VALUES ('f5770000-0000-4000-8000-000000000010','f5770000-0000-4000-8000-000000000008','owner')$q$,
  '42501',NULL,'Owner cannot assign the internal Owner representation to another user'
);
SELECT throws_ok(
  $q$UPDATE public.workspace_members SET role='viewer'
     WHERE workspace_id='f5770000-0000-4000-8000-000000000010'
       AND user_id='f5770000-0000-4000-8000-000000000001'$q$,
  '42501',NULL,'Owner cannot demote their own internal Owner representation'
);
SELECT throws_ok(
  $q$DELETE FROM public.workspace_members
     WHERE workspace_id='f5770000-0000-4000-8000-000000000010'
       AND user_id='f5770000-0000-4000-8000-000000000001'$q$,
  '42501',NULL,'Owner cannot delete their own internal Owner representation'
);

SELECT set_config('request.jwt.claim.sub','f5770000-0000-4000-8000-000000000001',true);
SELECT throws_ok(
  $q$INSERT INTO public.workspace_members (workspace_id,user_id,role)
     VALUES ('f5770000-0000-4000-8000-000000000011','f5770000-0000-4000-8000-000000000008','editor')$q$,
  '42501',NULL,'Owner cannot manage memberships in another workspace'
);

SELECT set_config('request.jwt.claim.sub','f5770000-0000-4000-8000-000000000002',true);
SELECT is(
  (SELECT count(*)::integer FROM public.workspace_members
   WHERE workspace_id='f5770000-0000-4000-8000-000000000011'),
  0,
  'Editor cannot read another workspace membership roster'
);
SELECT throws_ok(
  $q$INSERT INTO public.workspace_members (workspace_id,user_id,role)
     VALUES ('f5770000-0000-4000-8000-000000000010','f5770000-0000-4000-8000-000000000008','viewer')$q$,
  '42501',NULL,'Editor cannot manage workspace memberships'
);
UPDATE public.workspace_members SET role='viewer'
WHERE workspace_id='f5770000-0000-4000-8000-000000000010'
  AND user_id='f5770000-0000-4000-8000-000000000006';
DELETE FROM public.workspace_members
WHERE workspace_id='f5770000-0000-4000-8000-000000000010'
  AND user_id='f5770000-0000-4000-8000-000000000007';

SELECT set_config('request.jwt.claim.sub','f5770000-0000-4000-8000-000000000003',true);
SELECT is(
  (SELECT count(*)::integer FROM public.workspace_members
   WHERE workspace_id='f5770000-0000-4000-8000-000000000011'),
  0,
  'Viewer cannot read another workspace membership roster'
);
SELECT throws_ok(
  $q$INSERT INTO public.workspace_members (workspace_id,user_id,role)
     VALUES ('f5770000-0000-4000-8000-000000000010','f5770000-0000-4000-8000-000000000008','viewer')$q$,
  '42501',NULL,'Viewer cannot manage workspace memberships'
);
UPDATE public.workspace_members SET role='editor'
WHERE workspace_id='f5770000-0000-4000-8000-000000000010'
  AND user_id='f5770000-0000-4000-8000-000000000006';
DELETE FROM public.workspace_members
WHERE workspace_id='f5770000-0000-4000-8000-000000000010'
  AND user_id='f5770000-0000-4000-8000-000000000007';

SELECT set_config('request.jwt.claim.sub','f5770000-0000-4000-8000-000000000001',true);
SELECT is(
  (SELECT role FROM public.workspace_members
   WHERE workspace_id='f5770000-0000-4000-8000-000000000010'
     AND user_id='f5770000-0000-4000-8000-000000000006'),
  'editor',
  'Editor/Viewer cannot change another member role'
);
SELECT is(
  (SELECT count(*)::integer FROM public.workspace_members
   WHERE workspace_id='f5770000-0000-4000-8000-000000000010'
     AND user_id='f5770000-0000-4000-8000-000000000007'),
  1,
  'Editor/Viewer cannot revoke another member'
);

SELECT lives_ok(
  $q$UPDATE public.workspace_members SET role='viewer'
     WHERE workspace_id='f5770000-0000-4000-8000-000000000010'
       AND user_id='f5770000-0000-4000-8000-000000000006'$q$,
  'Owner can change an Editor to Viewer'
);
SELECT lives_ok(
  $q$DELETE FROM public.workspace_members
     WHERE workspace_id='f5770000-0000-4000-8000-000000000010'
       AND user_id='f5770000-0000-4000-8000-000000000007'$q$,
  'Owner can revoke a Viewer membership'
);
SELECT is(
  (SELECT role FROM public.workspace_members
   WHERE workspace_id='f5770000-0000-4000-8000-000000000010'
     AND user_id='f5770000-0000-4000-8000-000000000006'),
  'viewer',
  'Owner membership update is persisted'
);
SELECT is(
  (SELECT count(*)::integer FROM public.workspace_members
   WHERE workspace_id='f5770000-0000-4000-8000-000000000010'
     AND user_id='f5770000-0000-4000-8000-000000000007'),
  0,
  'Owner membership revocation is persisted'
);

SELECT * FROM finish();
ROLLBACK;

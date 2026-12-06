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
  ('f5770000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'legacy-forged-owner@example.test', now(), now());

INSERT INTO public.workspaces (id, user_id, modulo, name)
VALUES ('f5770000-0000-4000-8000-000000000010',
        'f5770000-0000-4000-8000-000000000001',
        'works', 'Legacy membership authorization');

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

SELECT plan(17);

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

SELECT * FROM finish();
ROLLBACK;

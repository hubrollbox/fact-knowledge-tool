-- Global Admin receives Owner-equivalent operational access to Vet without
-- becoming a workspace member or changing the customer's ownership.
-- All fixtures are local-test-only and rolled back.

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id, aud, role, email, created_at, updated_at)
VALUES
  ('a5762000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'vet-global-admin@example.test', now(), now()),
  ('a5762000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'vet-workspace-owner@example.test', now(), now());

UPDATE auth.users SET email_confirmed_at = now()
WHERE id = 'a5762000-0000-4000-8000-000000000001';

UPDATE public.fkt_account_approvals
SET status = 'approved',
    reviewed_at = clock_timestamp(),
    reviewed_by = user_id,
    review_note = 'Aprovação da fixture Global Admin Vet'
WHERE user_id IN (
  'a5762000-0000-4000-8000-000000000001',
  'a5762000-0000-4000-8000-000000000002'
);

INSERT INTO public.fkt_global_admins (user_id, note)
VALUES ('a5762000-0000-4000-8000-000000000001', 'Fixture de acesso Vet');

INSERT INTO public.workspaces (id, user_id, modulo, name)
VALUES (
  'b5762000-0000-4000-8000-000000000001',
  'a5762000-0000-4000-8000-000000000002',
  'canil',
  'Vet Global Admin RLS'
);

INSERT INTO public.workspace_modules (workspace_id, module_slug, is_active)
VALUES (
  'b5762000-0000-4000-8000-000000000001',
  'canil',
  true
);

INSERT INTO public.canil_animais (id, workspace_id, nome, sexo)
VALUES (
  'c5762000-0000-4000-8000-000000000001',
  'b5762000-0000-4000-8000-000000000001',
  'Animal Vet Global Admin',
  'femea'
);

SELECT plan(8);

SET LOCAL ROLE authenticated;
SELECT set_config(
  'request.jwt.claim.sub',
  'a5762000-0000-4000-8000-000000000001',
  true
);

SELECT ok(
  private.workspace_can_read('b5762000-0000-4000-8000-000000000001'::uuid),
  'Global Admin has Owner-equivalent workspace read authority'
);
SELECT ok(
  private.workspace_can_write('b5762000-0000-4000-8000-000000000001'::uuid),
  'Global Admin has Owner-equivalent workspace write authority'
);
SELECT is(
  private.workspace_role_for_current_user('b5762000-0000-4000-8000-000000000001'::uuid),
  NULL,
  'Global Admin does not receive a Core workspace role'
);
SELECT is(
  (SELECT count(*)::integer FROM public.canil_animais
   WHERE id = 'c5762000-0000-4000-8000-000000000001'),
  1,
  'Global Admin can read Vet records through the canil RLS policy'
);

UPDATE public.canil_animais
SET nome = 'Animal actualizado pelo Global Admin'
WHERE id = 'c5762000-0000-4000-8000-000000000001';
SELECT is(
  (SELECT nome FROM public.canil_animais
   WHERE id = 'c5762000-0000-4000-8000-000000000001'),
  'Animal actualizado pelo Global Admin',
  'Global Admin can update Vet records through the canil RLS policy'
);

INSERT INTO public.canil_animais (workspace_id, nome, sexo)
VALUES (
  'b5762000-0000-4000-8000-000000000001',
  'Animal criado pelo Global Admin',
  'macho'
);
SELECT is(
  (SELECT count(*)::integer FROM public.canil_animais
   WHERE workspace_id = 'b5762000-0000-4000-8000-000000000001'
     AND nome = 'Animal criado pelo Global Admin'),
  1,
  'Global Admin can insert Vet records through the canil RLS policy'
);

RESET ROLE;

SELECT is(
  (SELECT user_id FROM public.workspaces
   WHERE id = 'b5762000-0000-4000-8000-000000000001'),
  'a5762000-0000-4000-8000-000000000002'::uuid,
  'Vet workspace ownership remains with the customer'
);
SELECT is(
  (SELECT count(*)::integer FROM public.workspace_members
   WHERE workspace_id = 'b5762000-0000-4000-8000-000000000001'
     AND user_id = 'a5762000-0000-4000-8000-000000000001'),
  0,
  'Global Admin access does not create a workspace membership'
);

SELECT * FROM finish();
ROLLBACK;

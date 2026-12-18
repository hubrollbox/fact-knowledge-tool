-- Global Admin receives Owner-equivalent read access to Perito workspace data
-- without becoming a member or bypassing the module's closed direct-write path.
-- Local-test fixtures only; all changes are rolled back.

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id, aud, role, email, raw_user_meta_data, created_at, updated_at)
VALUES
  ('a6770000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'perito-global-admin@example.test', '{}'::jsonb, now(), now()),
  ('a6770000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'perito-owner-a@example.test', '{}'::jsonb, now(), now()),
  ('a6770000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'perito-owner-b@example.test', '{}'::jsonb, now(), now());

UPDATE auth.users
SET email_confirmed_at = now()
WHERE id = 'a6770000-0000-4000-8000-000000000001';

UPDATE public.fkt_account_approvals
SET status = 'approved',
    reviewed_at = clock_timestamp(),
    reviewed_by = user_id,
    review_note = 'Aprovação da fixture Global Admin Perito'
WHERE user_id IN (
  'a6770000-0000-4000-8000-000000000001',
  'a6770000-0000-4000-8000-000000000002',
  'a6770000-0000-4000-8000-000000000003'
);

INSERT INTO public.fkt_global_admins (user_id, created_by, note)
VALUES ('a6770000-0000-4000-8000-000000000001', 'a6770000-0000-4000-8000-000000000001', 'Fixture de acesso Perito');

INSERT INTO public.workspaces (id, user_id, modulo, name)
VALUES
  ('b6770000-0000-4000-8000-000000000001', 'a6770000-0000-4000-8000-000000000002', 'inspect', 'Perito Global Admin A'),
  ('b6770000-0000-4000-8000-000000000002', 'a6770000-0000-4000-8000-000000000003', 'inspect', 'Perito Global Admin B');

INSERT INTO public.workspace_modules (workspace_id, module_slug, is_active)
VALUES
  ('b6770000-0000-4000-8000-000000000001', 'perito', true),
  ('b6770000-0000-4000-8000-000000000002', 'perito', true);

INSERT INTO public.perito_cases (workspace_id, reference, title, created_by)
VALUES
  ('b6770000-0000-4000-8000-000000000001', 'GA-PERITO-A', 'Processo Perito A', 'a6770000-0000-4000-8000-000000000002'),
  ('b6770000-0000-4000-8000-000000000002', 'GA-PERITO-B', 'Processo Perito B', 'a6770000-0000-4000-8000-000000000003');

SELECT plan(7);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a6770000-0000-4000-8000-000000000001', true);
SELECT set_config('request.jwt.claims', '{"sub":"a6770000-0000-4000-8000-000000000001","role":"authenticated"}', true);

SELECT ok(
  private.workspace_can_read('b6770000-0000-4000-8000-000000000001'::uuid),
  'Global Admin has Owner-equivalent read authority in Perito workspace A'
);
SELECT ok(
  private.workspace_can_read('b6770000-0000-4000-8000-000000000002'::uuid),
  'Global Admin has Owner-equivalent read authority in Perito workspace B'
);
SELECT is(
  private.workspace_role_for_current_user('b6770000-0000-4000-8000-000000000001'::uuid),
  NULL,
  'Global Admin does not receive a Core workspace role'
);
SELECT is(
  (SELECT count(*)::integer FROM public.perito_cases),
  2,
  'Global Admin can read Perito cases across customer workspaces through RLS'
);
SELECT is(
  (SELECT count(*)::integer FROM public.workspace_members
   WHERE user_id = 'a6770000-0000-4000-8000-000000000001'),
  0,
  'Global Admin access does not create workspace memberships'
);
SELECT throws_ok(
  $test$INSERT INTO public.perito_cases (workspace_id, reference, title, created_by)
    VALUES ('b6770000-0000-4000-8000-000000000001', 'GA-DIRECT-WRITE', 'Direct write denied', 'a6770000-0000-4000-8000-000000000001')$test$,
  '42501', NULL,
  'Global Admin cannot bypass Perito server-side write operations'
);

RESET ROLE;
SELECT is(
  (SELECT user_id FROM public.workspaces
   WHERE id = 'b6770000-0000-4000-8000-000000000001'),
  'a6770000-0000-4000-8000-000000000002'::uuid,
  'Perito workspace ownership remains with the customer'
);

SELECT * FROM finish();
ROLLBACK;

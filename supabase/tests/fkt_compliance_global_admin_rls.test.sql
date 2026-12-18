-- Global Admin receives Owner-equivalent read access to Compliance workspace data
-- without becoming a member or bypassing the module's active-write requirement.
-- Local-test fixtures only; all changes are rolled back.

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id, aud, role, email, raw_user_meta_data, created_at, updated_at)
VALUES
  ('c6770000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'compliance-global-admin@example.test', '{}'::jsonb, now(), now()),
  ('c6770000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'compliance-owner-a@example.test', '{}'::jsonb, now(), now()),
  ('c6770000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'compliance-owner-b@example.test', '{}'::jsonb, now(), now());

UPDATE auth.users
SET email_confirmed_at = now()
WHERE id = 'c6770000-0000-4000-8000-000000000001';

UPDATE public.fkt_account_approvals
SET status = 'approved',
    reviewed_at = clock_timestamp(),
    reviewed_by = user_id,
    review_note = 'Aprovação da fixture Global Admin Compliance'
WHERE user_id IN (
  'c6770000-0000-4000-8000-000000000001',
  'c6770000-0000-4000-8000-000000000002',
  'c6770000-0000-4000-8000-000000000003'
);

INSERT INTO public.fkt_global_admins (user_id, created_by, note)
VALUES ('c6770000-0000-4000-8000-000000000001', 'c6770000-0000-4000-8000-000000000001', 'Fixture de acesso Compliance');

INSERT INTO public.workspaces (id, user_id, modulo, name)
VALUES
  ('d6770000-0000-4000-8000-000000000001', 'c6770000-0000-4000-8000-000000000002', 'compliance', 'Compliance Global Admin A'),
  ('d6770000-0000-4000-8000-000000000002', 'c6770000-0000-4000-8000-000000000003', 'compliance', 'Compliance Global Admin B');

-- Deliberately inactive: Global Admin read access is independent from entitlement,
-- while Compliance write operations still require the module to be active.
INSERT INTO public.workspace_modules (workspace_id, module_slug, is_active)
VALUES
  ('d6770000-0000-4000-8000-000000000001', 'compliance', false),
  ('d6770000-0000-4000-8000-000000000002', 'compliance', false);

INSERT INTO public.compliance_profiles (workspace_id, legal_name, created_by)
VALUES
  ('d6770000-0000-4000-8000-000000000001', 'Entidade Compliance A', 'c6770000-0000-4000-8000-000000000002'),
  ('d6770000-0000-4000-8000-000000000002', 'Entidade Compliance B', 'c6770000-0000-4000-8000-000000000003');

INSERT INTO public.compliance_treatments (workspace_id, reference, name, organisation_role, created_by)
VALUES
  ('d6770000-0000-4000-8000-000000000001', 'GA-COMP-A', 'Tratamento Compliance A', 'processor', 'c6770000-0000-4000-8000-000000000002'),
  ('d6770000-0000-4000-8000-000000000002', 'GA-COMP-B', 'Tratamento Compliance B', 'processor', 'c6770000-0000-4000-8000-000000000003');

SELECT plan(8);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'c6770000-0000-4000-8000-000000000001', true);
SELECT set_config('request.jwt.claims', '{"sub":"c6770000-0000-4000-8000-000000000001","role":"authenticated"}', true);

SELECT ok(
  private.workspace_module_access_allowed('d6770000-0000-4000-8000-000000000001'::uuid, 'compliance'),
  'Global Admin module gate permits operational read access even while Compliance is inactive'
);
SELECT ok(
  private.workspace_can_read('d6770000-0000-4000-8000-000000000001'::uuid),
  'Global Admin has Owner-equivalent read authority in Compliance workspace A'
);
SELECT is(
  (SELECT count(*)::integer FROM public.compliance_profiles),
  2,
  'Global Admin can read Compliance profiles across customer workspaces through RLS'
);
SELECT is(
  (SELECT count(*)::integer FROM public.compliance_treatments),
  2,
  'Global Admin can read Compliance treatments across customer workspaces through RLS'
);
SELECT is(
  (SELECT count(*)::integer FROM public.workspace_members
   WHERE user_id = 'c6770000-0000-4000-8000-000000000001'),
  0,
  'Global Admin access does not create workspace memberships'
);
SELECT throws_ok(
  $test$INSERT INTO public.compliance_treatments (workspace_id, reference, name, organisation_role, created_by)
    VALUES ('d6770000-0000-4000-8000-000000000001', 'GA-DIRECT-WRITE', 'Direct write denied', 'processor', 'c6770000-0000-4000-8000-000000000001')$test$,
  '42501', NULL,
  'Global Admin cannot bypass the Compliance server-side write path'
);
SELECT throws_ok(
  $test$SELECT private.compliance_save_treatment(
    'd6770000-0000-4000-8000-000000000001'::uuid, NULL::uuid,
    'GA-INACTIVE', 'Inactive module write denied', NULL, 'processor',
    ARRAY[]::text[], ARRAY[]::text[], ARRAY[]::text[], ARRAY[]::text[],
    false, ARRAY[]::text[], NULL, NULL, NULL, false, NULL, 'draft',
    'Global Admin inactive-module write test'
  )$test$,
  '42501', NULL,
  'Global Admin cannot create Compliance treatments while the module is inactive'
);

RESET ROLE;
SELECT is(
  (SELECT user_id FROM public.workspaces
   WHERE id = 'd6770000-0000-4000-8000-000000000001'),
  'c6770000-0000-4000-8000-000000000002'::uuid,
  'Compliance workspace ownership remains with the customer'
);

SELECT * FROM finish();
ROLLBACK;

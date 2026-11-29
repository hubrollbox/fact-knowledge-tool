-- Behavioural authorization tests for Inspect establishment memberships.
-- Local/CI only. All fixtures are rolled back.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;

INSERT INTO auth.users (id, aud, role, email, created_at, updated_at)
VALUES
  ('a1000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'inspect-owner@example.test', now(), now()),
  ('a1000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'inspect-admin@example.test', now(), now()),
  ('a1000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'inspect-manager@example.test', now(), now()),
  ('a1000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'inspect-staff@example.test', now(), now()),
  ('a1000000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'inspect-outsider@example.test', now(), now());

INSERT INTO public.workspaces (id, user_id, modulo, name)
VALUES ('b1000000-0000-4000-8000-000000000001',
        'a1000000-0000-4000-8000-000000000001',
        'inspect', 'Inspect membership authorization test');

INSERT INTO public.workspace_members (workspace_id, user_id, role)
VALUES
  ('b1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000002', 'admin'),
  ('b1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000003', 'viewer'),
  ('b1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000004', 'viewer'),
  ('b1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000005', 'viewer');

SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);

INSERT INTO public.inspect_organisations (workspace_id, organisation_type, display_name)
VALUES ('b1000000-0000-4000-8000-000000000001', 'operator', 'Organização de teste');

INSERT INTO public.inspect_establishments (inspect_organisation_id, display_name)
SELECT id, 'Estabelecimento de teste'
FROM public.inspect_organisations
WHERE workspace_id = 'b1000000-0000-4000-8000-000000000001';

SELECT plan(16);

-- Only Core owner/admin can bootstrap the first manager.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000002', true);
SELECT lives_ok(
  $$ INSERT INTO public.inspect_establishment_memberships
       (inspect_organisation_id, establishment_id, user_id, role)
     SELECT io.id, e.id, 'a1000000-0000-4000-8000-000000000003', 'manager'
     FROM public.inspect_organisations io
     JOIN public.inspect_establishments e ON e.inspect_organisation_id = io.id
     WHERE io.workspace_id = 'b1000000-0000-4000-8000-000000000001' $$,
  'Core admin can appoint the first manager'
);
RESET ROLE;

-- Once a manager exists, Core admin cannot appoint a second one.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000002', true);
SELECT throws_ok(
  $$ INSERT INTO public.inspect_establishment_memberships
       (inspect_organisation_id, establishment_id, user_id, role)
     SELECT io.id, e.id, 'a1000000-0000-4000-8000-000000000005', 'manager'
     FROM public.inspect_organisations io
     JOIN public.inspect_establishments e ON e.inspect_organisation_id = io.id
     WHERE io.workspace_id = 'b1000000-0000-4000-8000-000000000001' $$,
  '42501', NULL, 'Core admin cannot appoint a second active manager'
);
RESET ROLE;

-- Manager can grant a lower operational role to another workspace member.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000003', true);
SELECT lives_ok(
  $$ INSERT INTO public.inspect_establishment_memberships
       (inspect_organisation_id, establishment_id, user_id, role)
     SELECT io.id, e.id, 'a1000000-0000-4000-8000-000000000004', 'staff'
     FROM public.inspect_organisations io
     JOIN public.inspect_establishments e ON e.inspect_organisation_id = io.id
     WHERE io.workspace_id = 'b1000000-0000-4000-8000-000000000001' $$,
  'Active manager can appoint staff'
);
SELECT throws_ok(
  $$ INSERT INTO public.inspect_establishment_memberships
       (inspect_organisation_id, establishment_id, user_id, role)
     SELECT io.id, e.id, 'a1000000-0000-4000-8000-000000000005', 'manager'
     FROM public.inspect_organisations io
     JOIN public.inspect_establishments e ON e.inspect_organisation_id = io.id
     WHERE io.workspace_id = 'b1000000-0000-4000-8000-000000000001' $$,
  '42501', NULL, 'Manager cannot appoint another manager'
);
SELECT throws_ok(
  $$ INSERT INTO public.inspect_establishment_memberships
       (inspect_organisation_id, establishment_id, user_id, role)
     SELECT io.id, e.id, 'a1000000-0000-4000-8000-000000000003', 'staff'
     FROM public.inspect_organisations io
     JOIN public.inspect_establishments e ON e.inspect_organisation_id = io.id
     WHERE io.workspace_id = 'b1000000-0000-4000-8000-000000000001' $$,
  '42501', NULL, 'Manager cannot grant a role to themself'
);
RESET ROLE;

-- Staff cannot manage memberships.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000004', true);
SELECT throws_ok(
  $$ INSERT INTO public.inspect_establishment_memberships
       (inspect_organisation_id, establishment_id, user_id, role)
     SELECT io.id, e.id, 'a1000000-0000-4000-8000-000000000005', 'haccp_responsible'
     FROM public.inspect_organisations io
     JOIN public.inspect_establishments e ON e.inspect_organisation_id = io.id
     WHERE io.workspace_id = 'b1000000-0000-4000-8000-000000000001' $$,
  '42501', NULL, 'Staff cannot assign establishment roles'
);
SELECT is((SELECT count(*)::integer FROM public.inspect_areas), 0,
          'Staff sees no areas before one is created');
RESET ROLE;

-- Core owner has no operational access without an Inspect membership.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);
SELECT throws_ok(
  $$ INSERT INTO public.inspect_areas (inspect_organisation_id, establishment_id, code, name)
     SELECT io.id, e.id, 'KITCHEN', 'Cozinha'
     FROM public.inspect_organisations io
     JOIN public.inspect_establishments e ON e.inspect_organisation_id = io.id
     WHERE io.workspace_id = 'b1000000-0000-4000-8000-000000000001' $$,
  '42501', NULL, 'Core owner without Inspect role cannot create operational data'
);
RESET ROLE;

-- Manager can create areas; staff can read them but cannot create.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000003', true);
SELECT lives_ok(
  $$ INSERT INTO public.inspect_areas (inspect_organisation_id, establishment_id, code, name)
     SELECT io.id, e.id, 'KITCHEN', 'Cozinha'
     FROM public.inspect_organisations io
     JOIN public.inspect_establishments e ON e.inspect_organisation_id = io.id
     WHERE io.workspace_id = 'b1000000-0000-4000-8000-000000000001' $$,
  'Manager can create an establishment area'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000004', true);
SELECT is((SELECT count(*)::integer FROM public.inspect_areas), 1,
          'Active staff can read areas in their establishment');
SELECT throws_ok(
  $$ INSERT INTO public.inspect_areas (inspect_organisation_id, establishment_id, code, name)
     SELECT io.id, e.id, 'STORE', 'Armazém'
     FROM public.inspect_organisations io
     JOIN public.inspect_establishments e ON e.inspect_organisation_id = io.id
     WHERE io.workspace_id = 'b1000000-0000-4000-8000-000000000001' $$,
  '42501', NULL, 'Staff cannot create areas'
);
RESET ROLE;

DELETE FROM public.workspace_members
WHERE workspace_id = 'b1000000-0000-4000-8000-000000000001'
  AND user_id = 'a1000000-0000-4000-8000-000000000004';

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000004', true);
SELECT is(
  (SELECT count(*)::integer FROM public.inspect_areas),
  0,
  'Removing Core workspace membership revokes Inspect operational access'
);
RESET ROLE;

-- Manager may revoke staff, but cannot revoke their own manager membership.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000003', true);
UPDATE public.inspect_establishment_memberships
SET valid_until = now()
WHERE user_id = 'a1000000-0000-4000-8000-000000000004'
  AND role = 'staff' AND valid_until IS NULL;
SELECT is(
  (SELECT valid_until IS NOT NULL
   FROM public.inspect_establishment_memberships
   WHERE user_id = 'a1000000-0000-4000-8000-000000000004'
     AND role = 'staff'),
  true,
  'Manager can terminate staff membership'
);

UPDATE public.inspect_establishment_memberships
SET valid_until = now()
WHERE user_id = 'a1000000-0000-4000-8000-000000000003'
  AND role = 'manager' AND valid_until IS NULL;
SELECT is(
  (SELECT valid_until IS NULL
   FROM public.inspect_establishment_memberships
   WHERE user_id = 'a1000000-0000-4000-8000-000000000003'
     AND role = 'manager'),
  true,
  'Manager cannot revoke their own membership'
);
RESET ROLE;

-- Core owner can terminate a manager; Core admin can then appoint a replacement.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);
UPDATE public.inspect_establishment_memberships
SET valid_until = now()
WHERE user_id = 'a1000000-0000-4000-8000-000000000003'
  AND role = 'manager' AND valid_until IS NULL;
SELECT is(
  (SELECT valid_until IS NOT NULL
   FROM public.inspect_establishment_memberships
   WHERE user_id = 'a1000000-0000-4000-8000-000000000003'
     AND role = 'manager'),
  true,
  'Core owner can terminate the active manager'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000002', true);
SELECT lives_ok(
  $$ INSERT INTO public.inspect_establishment_memberships
       (inspect_organisation_id, establishment_id, user_id, role)
     SELECT io.id, e.id, 'a1000000-0000-4000-8000-000000000005', 'manager'
     FROM public.inspect_organisations io
     JOIN public.inspect_establishments e ON e.inspect_organisation_id = io.id
     WHERE io.workspace_id = 'b1000000-0000-4000-8000-000000000001' $$,
  'Core admin can appoint a replacement after previous manager is terminated'
);
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;

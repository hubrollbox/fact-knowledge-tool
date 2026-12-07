-- Behavioural authorization tests for Inspect establishment memberships.
-- Local/CI only. All fixtures are rolled back.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;

INSERT INTO auth.users (id, aud, role, email, created_at, updated_at)
VALUES
  ('a1000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'inspect-owner@example.test', now(), now()),
  ('a1000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'inspect-editor@example.test', now(), now()),
  ('a1000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'inspect-manager@example.test', now(), now()),
  ('a1000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'inspect-staff@example.test', now(), now()),
  ('a1000000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'inspect-replacement-manager@example.test', now(), now()),
  ('a1000000-0000-4000-8000-000000000006', 'authenticated', 'authenticated', 'inspect-lifecycle-staff@example.test', now(), now()),
  ('a1000000-0000-4000-8000-000000000007', 'authenticated', 'authenticated', 'inspect-core-viewer@example.test', now(), now());

INSERT INTO public.workspaces (id, user_id, modulo, name)
VALUES ('b1000000-0000-4000-8000-000000000001',
        'a1000000-0000-4000-8000-000000000001',
        'inspect', 'Inspect membership authorization test');

INSERT INTO public.workspace_members (workspace_id, user_id, role)
VALUES
  ('b1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000002', 'editor'),
  ('b1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000003', 'editor'),
  ('b1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000004', 'editor'),
  ('b1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000005', 'editor'),
  ('b1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000006', 'editor'),
  ('b1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000007', 'viewer');

SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);

INSERT INTO public.inspect_organisations (workspace_id, organisation_type, display_name)
VALUES ('b1000000-0000-4000-8000-000000000001', 'operator', 'Organização de teste');

INSERT INTO public.inspect_establishments (inspect_organisation_id, display_name)
SELECT id, 'Estabelecimento de teste'
FROM public.inspect_organisations
WHERE workspace_id = 'b1000000-0000-4000-8000-000000000001';

SELECT plan(63);

-- Only the workspace Owner can bootstrap the first Inspect manager.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);
SELECT lives_ok(
  $q$ INSERT INTO public.inspect_establishment_memberships
       (inspect_organisation_id, establishment_id, user_id, role)
     SELECT io.id, e.id, 'a1000000-0000-4000-8000-000000000003', 'manager'
     FROM public.inspect_organisations io
     JOIN public.inspect_establishments e ON e.inspect_organisation_id = io.id
     WHERE io.workspace_id = 'b1000000-0000-4000-8000-000000000001' $q$,
  'Workspace Owner can appoint the first manager'
);
RESET ROLE;

-- An Editor cannot appoint a second manager; only the Owner manages Core membership.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000002', true);
SELECT throws_ok(
  $q$ INSERT INTO public.inspect_establishment_memberships
       (inspect_organisation_id, establishment_id, user_id, role)
     SELECT io.id, e.id, 'a1000000-0000-4000-8000-000000000005', 'manager'
     FROM public.inspect_organisations io
     JOIN public.inspect_establishments e ON e.inspect_organisation_id = io.id
     WHERE io.workspace_id = 'b1000000-0000-4000-8000-000000000001' $q$,
  '42501', NULL, 'Editor cannot appoint a second active manager'
);
RESET ROLE;

-- Manager can grant a lower operational role to another workspace member.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000003', true);
SELECT is(
  (SELECT count(*)::integer FROM public.workspace_members
   WHERE workspace_id = 'b1000000-0000-4000-8000-000000000001'),
  7,
  'Active Inspect manager can list Core members without managing Core memberships'
);
SELECT lives_ok(
  $q$ INSERT INTO public.inspect_establishment_memberships
       (inspect_organisation_id, establishment_id, user_id, role)
     SELECT io.id, e.id, 'a1000000-0000-4000-8000-000000000004', 'staff'
     FROM public.inspect_organisations io
     JOIN public.inspect_establishments e ON e.inspect_organisation_id = io.id
     WHERE io.workspace_id = 'b1000000-0000-4000-8000-000000000001' $q$,
  'Active manager can appoint staff'
);
SELECT throws_ok(
  $q$ INSERT INTO public.inspect_establishment_memberships
       (inspect_organisation_id, establishment_id, user_id, role)
     SELECT io.id, e.id, 'a1000000-0000-4000-8000-000000000007', 'staff'
     FROM public.inspect_organisations io
     JOIN public.inspect_establishments e ON e.inspect_organisation_id = io.id
     WHERE io.workspace_id = 'b1000000-0000-4000-8000-000000000001' $q$,
  '42501', NULL, 'Core Viewer cannot be assigned a write-capable Inspect staff role'
);
SELECT throws_ok(
  $q$ INSERT INTO public.inspect_establishment_memberships
       (inspect_organisation_id, establishment_id, user_id, role)
     SELECT io.id, e.id, 'a1000000-0000-4000-8000-000000000005', 'manager'
     FROM public.inspect_organisations io
     JOIN public.inspect_establishments e ON e.inspect_organisation_id = io.id
     WHERE io.workspace_id = 'b1000000-0000-4000-8000-000000000001' $q$,
  '42501', NULL, 'Manager cannot appoint another manager'
);
SELECT throws_ok(
  $q$ INSERT INTO public.inspect_establishment_memberships
       (inspect_organisation_id, establishment_id, user_id, role)
     SELECT io.id, e.id, 'a1000000-0000-4000-8000-000000000003', 'staff'
     FROM public.inspect_organisations io
     JOIN public.inspect_establishments e ON e.inspect_organisation_id = io.id
     WHERE io.workspace_id = 'b1000000-0000-4000-8000-000000000001' $q$,
  '42501', NULL, 'Manager cannot grant a role to themself'
);
RESET ROLE;

-- Staff cannot manage memberships.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000004', true);
SELECT throws_ok(
  $q$ INSERT INTO public.inspect_establishment_memberships
       (inspect_organisation_id, establishment_id, user_id, role)
     SELECT io.id, e.id, 'a1000000-0000-4000-8000-000000000005', 'haccp_responsible'
     FROM public.inspect_organisations io
     JOIN public.inspect_establishments e ON e.inspect_organisation_id = io.id
     WHERE io.workspace_id = 'b1000000-0000-4000-8000-000000000001' $q$,
  '42501', NULL, 'Staff cannot assign establishment roles'
);
SELECT is((SELECT count(*)::integer FROM public.inspect_areas), 0,
          'Staff sees no areas before one is created');
RESET ROLE;

-- Core owner has no operational access without an Inspect membership.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);
SELECT throws_ok(
  $q$ INSERT INTO public.inspect_areas (inspect_organisation_id, establishment_id, code, name)
     SELECT io.id, e.id, 'KITCHEN', 'Cozinha'
     FROM public.inspect_organisations io
     JOIN public.inspect_establishments e ON e.inspect_organisation_id = io.id
     WHERE io.workspace_id = 'b1000000-0000-4000-8000-000000000001' $q$,
  '42501', NULL, 'Core owner without Inspect role cannot create operational data'
);
RESET ROLE;

-- Manager can create areas; staff can read them but cannot create.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000003', true);
SELECT lives_ok(
  $q$ INSERT INTO public.inspect_areas (inspect_organisation_id, establishment_id, code, name)
     SELECT io.id, e.id, 'KITCHEN', 'Cozinha'
     FROM public.inspect_organisations io
     JOIN public.inspect_establishments e ON e.inspect_organisation_id = io.id
     WHERE io.workspace_id = 'b1000000-0000-4000-8000-000000000001' $q$,
  'Manager can create an establishment area'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000004', true);
SELECT is((SELECT count(*)::integer FROM public.inspect_areas), 1,
          'Active staff can read areas in their establishment');
SELECT throws_ok(
  $q$ INSERT INTO public.inspect_areas (inspect_organisation_id, establishment_id, code, name)
     SELECT io.id, e.id, 'STORE', 'Armazém'
     FROM public.inspect_organisations io
     JOIN public.inspect_establishments e ON e.inspect_organisation_id = io.id
     WHERE io.workspace_id = 'b1000000-0000-4000-8000-000000000001' $q$,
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

-- Core Owner can terminate a manager and appoint a replacement.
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
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);
SELECT lives_ok(
  $q$ INSERT INTO public.inspect_establishment_memberships
       (inspect_organisation_id, establishment_id, user_id, role)
     SELECT io.id, e.id, 'a1000000-0000-4000-8000-000000000005', 'manager'
     FROM public.inspect_organisations io
     JOIN public.inspect_establishments e ON e.inspect_organisation_id = io.id
     WHERE io.workspace_id = 'b1000000-0000-4000-8000-000000000001' $q$,
  'Core Owner can appoint a replacement after previous manager is terminated'
);
RESET ROLE;


-- Lifecycle-state policy: historical reads are management-only; all writes
-- and staff access stop when either organisation or establishment is inactive.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000005', true);
SELECT lives_ok(
  $q$ INSERT INTO public.inspect_establishment_memberships
       (inspect_organisation_id, establishment_id, user_id, role)
     SELECT io.id, e.id, 'a1000000-0000-4000-8000-000000000006', 'staff'
     FROM public.inspect_organisations io
     JOIN public.inspect_establishments e ON e.inspect_organisation_id = io.id
     WHERE io.workspace_id = 'b1000000-0000-4000-8000-000000000001' $q$,
  'Manager can appoint lifecycle test staff'
);
RESET ROLE;
SELECT is(
  (SELECT count(*)::integer FROM public.inspect_establishment_memberships
   WHERE user_id='a1000000-0000-4000-8000-000000000006'
     AND role='staff' AND valid_until IS NULL),
  1,
  'Lifecycle test staff membership exists before suspension'
);

-- Suspended organisation.
UPDATE public.inspect_organisations SET status='suspended'
WHERE workspace_id='b1000000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000005',true);
SELECT ok(NOT private.inspect_has_active_establishment_role(
 (SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'),(SELECT id FROM public.inspect_establishments WHERE inspect_organisation_id=(SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001')),ARRAY['manager']::text[]),
 'Suspensão bloqueia autorização operacional do gerente');
SELECT ok(private.inspect_can_read_establishment_history(
 (SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'),(SELECT id FROM public.inspect_establishments WHERE inspect_organisation_id=(SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'))),
 'Gerente mantém autorização de leitura histórica durante suspensão');
SELECT is((SELECT count(*)::integer FROM public.inspect_areas),1,
 'Gerente consulta histórico de áreas durante suspensão');
SELECT throws_ok(
 $q$ INSERT INTO public.inspect_areas(inspect_organisation_id,establishment_id,code,name)
    VALUES((SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'),(SELECT id FROM public.inspect_establishments WHERE inspect_organisation_id=(SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001')),'BLOCKED-SUSP','Bloqueado') $q$,
 '42501',NULL,'Suspensão bloqueia novas operações de escrita');
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000006',true);
SELECT ok(NOT private.inspect_has_active_establishment_role(
 (SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'),(SELECT id FROM public.inspect_establishments WHERE inspect_organisation_id=(SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001')),ARRAY['staff']::text[]),
 'Suspensão bloqueia acesso operacional do colaborador');
SELECT ok(NOT private.inspect_can_read_establishment_history(
 (SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'),(SELECT id FROM public.inspect_establishments WHERE inspect_organisation_id=(SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'))),
 'Colaborador não recebe acesso histórico de gestão durante suspensão');
SELECT is((SELECT count(*)::integer FROM public.inspect_areas),0,
 'Colaborador não consulta áreas durante suspensão');
RESET ROLE;
UPDATE public.inspect_organisations SET status='active'
WHERE workspace_id='b1000000-0000-4000-8000-000000000001';

-- Archived organisation.
UPDATE public.inspect_organisations SET status='archived'
WHERE workspace_id='b1000000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000005',true);
SELECT ok(NOT private.inspect_has_active_establishment_role(
 (SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'),(SELECT id FROM public.inspect_establishments WHERE inspect_organisation_id=(SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001')),ARRAY['manager']::text[]),
 'Arquivo da organização bloqueia autorização operacional do gerente');
SELECT ok(private.inspect_can_read_establishment_history(
 (SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'),(SELECT id FROM public.inspect_establishments WHERE inspect_organisation_id=(SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'))),
 'Gerente mantém autorização histórica na organização arquivada');
SELECT is((SELECT count(*)::integer FROM public.inspect_areas),1,
 'Gerente consulta histórico de áreas na organização arquivada');
SELECT throws_ok(
 $q$ INSERT INTO public.inspect_areas(inspect_organisation_id,establishment_id,code,name)
    VALUES((SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'),(SELECT id FROM public.inspect_establishments WHERE inspect_organisation_id=(SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001')),'BLOCKED-ORG','Bloqueado') $q$,
 '42501',NULL,'Arquivo da organização bloqueia escrita');
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000006',true);
SELECT ok(NOT private.inspect_has_active_establishment_role(
 (SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'),(SELECT id FROM public.inspect_establishments WHERE inspect_organisation_id=(SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001')),ARRAY['staff']::text[]),
 'Arquivo da organização bloqueia acesso operacional do colaborador');
SELECT ok(NOT private.inspect_can_read_establishment_history(
 (SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'),(SELECT id FROM public.inspect_establishments WHERE inspect_organisation_id=(SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'))),
 'Colaborador não recebe acesso histórico na organização arquivada');
SELECT is((SELECT count(*)::integer FROM public.inspect_areas),0,
 'Colaborador não consulta áreas na organização arquivada');
RESET ROLE;
UPDATE public.inspect_organisations SET status='active'
WHERE workspace_id='b1000000-0000-4000-8000-000000000001';

-- Inactive establishment.
UPDATE public.inspect_establishments SET status='inactive'
WHERE inspect_organisation_id=(SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000005',true);
SELECT ok(NOT private.inspect_has_active_establishment_role(
 (SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'),(SELECT id FROM public.inspect_establishments WHERE inspect_organisation_id=(SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001')),ARRAY['manager']::text[]),
 'Inactivação do estabelecimento bloqueia autorização operacional do gerente');
SELECT ok(private.inspect_can_read_establishment_history(
 (SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'),(SELECT id FROM public.inspect_establishments WHERE inspect_organisation_id=(SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'))),
 'Gerente mantém autorização histórica no estabelecimento inactivo');
SELECT is((SELECT count(*)::integer FROM public.inspect_areas),1,
 'Gerente consulta histórico de áreas no estabelecimento inactivo');
SELECT throws_ok(
 $q$ INSERT INTO public.inspect_areas(inspect_organisation_id,establishment_id,code,name)
    VALUES((SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'),(SELECT id FROM public.inspect_establishments WHERE inspect_organisation_id=(SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001')),'BLOCKED-INACT','Bloqueado') $q$,
 '42501',NULL,'Estabelecimento inactivo bloqueia escrita');
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000006',true);
SELECT ok(NOT private.inspect_has_active_establishment_role(
 (SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'),(SELECT id FROM public.inspect_establishments WHERE inspect_organisation_id=(SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001')),ARRAY['staff']::text[]),
 'Estabelecimento inactivo bloqueia acesso operacional do colaborador');
SELECT ok(NOT private.inspect_can_read_establishment_history(
 (SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'),(SELECT id FROM public.inspect_establishments WHERE inspect_organisation_id=(SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'))),
 'Colaborador não recebe acesso histórico no estabelecimento inactivo');
SELECT is((SELECT count(*)::integer FROM public.inspect_areas),0,
 'Colaborador não consulta áreas no estabelecimento inactivo');
RESET ROLE;
UPDATE public.inspect_establishments SET status='active'
WHERE inspect_organisation_id=(SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001');

-- Archived establishment.
UPDATE public.inspect_establishments SET status='archived'
WHERE inspect_organisation_id=(SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000005',true);
SELECT ok(NOT private.inspect_has_active_establishment_role(
 (SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'),(SELECT id FROM public.inspect_establishments WHERE inspect_organisation_id=(SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001')),ARRAY['manager']::text[]),
 'Arquivo do estabelecimento bloqueia autorização operacional do gerente');
SELECT ok(private.inspect_can_read_establishment_history(
 (SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'),(SELECT id FROM public.inspect_establishments WHERE inspect_organisation_id=(SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'))),
 'Gerente mantém autorização histórica no estabelecimento arquivado');
SELECT is((SELECT count(*)::integer FROM public.inspect_areas),1,
 'Gerente consulta histórico de áreas no estabelecimento arquivado');
SELECT throws_ok(
 $q$ INSERT INTO public.inspect_areas(inspect_organisation_id,establishment_id,code,name)
    VALUES((SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'),(SELECT id FROM public.inspect_establishments WHERE inspect_organisation_id=(SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001')),'BLOCKED-ARCH','Bloqueado') $q$,
 '42501',NULL,'Arquivo do estabelecimento bloqueia escrita');
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000006',true);
SELECT ok(NOT private.inspect_has_active_establishment_role(
 (SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'),(SELECT id FROM public.inspect_establishments WHERE inspect_organisation_id=(SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001')),ARRAY['staff']::text[]),
 'Arquivo do estabelecimento bloqueia acesso operacional do colaborador');
SELECT ok(NOT private.inspect_can_read_establishment_history(
 (SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'),(SELECT id FROM public.inspect_establishments WHERE inspect_organisation_id=(SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'))),
 'Colaborador não recebe acesso histórico no estabelecimento arquivado');
SELECT is((SELECT count(*)::integer FROM public.inspect_areas),0,
 'Colaborador não consulta áreas no estabelecimento arquivado');
RESET ROLE;
UPDATE public.inspect_establishments SET status='active'
WHERE inspect_organisation_id=(SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001');


-- Even during suspension, offboarding remains available to the manager, while
-- granting new operational roles is blocked.
UPDATE public.inspect_organisations SET status='suspended'
WHERE workspace_id='b1000000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000005',true);
SELECT throws_ok(
 $q$ INSERT INTO public.inspect_establishment_memberships
      (inspect_organisation_id,establishment_id,user_id,role)
    SELECT io.id,e.id,'a1000000-0000-4000-8000-000000000006','haccp_responsible'
    FROM public.inspect_organisations io JOIN public.inspect_establishments e ON e.inspect_organisation_id=io.id
    WHERE io.workspace_id='b1000000-0000-4000-8000-000000000001' $q$,
 '42501',NULL,'Suspensão bloqueia novas atribuições operacionais');
SELECT ok(
  private.inspect_can_manage_establishment_membership(
    (SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'),
    (SELECT id FROM public.inspect_establishments WHERE inspect_organisation_id=(SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001')),
    'a1000000-0000-4000-8000-000000000006',
    'staff',
    'revoke'
  ),
  'Manager mantém autorização de revogação durante suspensão'
);
SELECT lives_ok(
 $q$ UPDATE public.inspect_establishment_memberships
    SET valid_until=clock_timestamp()
    WHERE user_id='a1000000-0000-4000-8000-000000000006'
      AND role='staff' AND valid_until IS NULL $q$,
 'Gerente pode revogar função de colaborador durante suspensão');
SELECT is(
 (SELECT valid_until IS NOT NULL FROM public.inspect_establishment_memberships
  WHERE user_id='a1000000-0000-4000-8000-000000000006' AND role='staff'),
 true,'Revogação durante suspensão fica registada no histórico');
RESET ROLE;

UPDATE public.inspect_organisations SET status='active'
WHERE workspace_id='b1000000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000006',true);
SELECT ok(NOT private.inspect_has_active_establishment_role(
 (SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'),
 (SELECT id FROM public.inspect_establishments WHERE inspect_organisation_id=(SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001')),
 ARRAY['staff']::text[]),
 'Reactivar organização não restaura função Inspect terminada');
SELECT is((SELECT count(*)::integer FROM public.inspect_areas),0,
 'Colaborador continua sem acesso operacional depois da reactivação da organização');
RESET ROLE;
-- The replacement manager assigns a dedicated Inspect viewer to a
-- different workspace member. Cache fixture IDs before switching to the
-- viewer so the negative INSERT test cannot silently insert zero rows.
SELECT set_config('test.inspect_org_id',
  (SELECT id::text FROM public.inspect_organisations
   WHERE workspace_id='b1000000-0000-4000-8000-000000000001'), true);
SELECT set_config('test.inspect_establishment_id',
  (SELECT id::text FROM public.inspect_establishments
   WHERE inspect_organisation_id=current_setting('test.inspect_org_id')::uuid), true);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000005',true);
SELECT lives_ok(
 $q$ INSERT INTO public.inspect_establishment_memberships
      (inspect_organisation_id,establishment_id,user_id,role)
    VALUES(current_setting('test.inspect_org_id')::uuid,
           current_setting('test.inspect_establishment_id')::uuid,
           'a1000000-0000-4000-8000-000000000007','viewer') $q$,
 'Active manager can assign a dedicated read-only Inspect viewer');
RESET ROLE;

-- Manager creates catalogue fixtures; the dedicated viewer must be able to
-- read them without receiving staff or write privileges.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000005',true);
INSERT INTO public.inspect_food_products(inspect_organisation_id,establishment_id,product_code,name)
VALUES(current_setting('test.inspect_org_id')::uuid,
       current_setting('test.inspect_establishment_id')::uuid,
       'VIEWER-READ-PRODUCT','Produto de teste para leitura Viewer');
INSERT INTO public.inspect_suppliers(inspect_organisation_id,establishment_id,display_name)
VALUES(current_setting('test.inspect_org_id')::uuid,
       current_setting('test.inspect_establishment_id')::uuid,
       'Fornecedor de teste para leitura Viewer');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000007',true);
SELECT ok(private.inspect_can_read_establishment_history(
 (SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'),
 (SELECT id FROM public.inspect_establishments WHERE inspect_organisation_id=(SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'))),
 'Inspect viewer can read establishment history');
SELECT is((SELECT count(*)::integer FROM public.inspect_areas),1,
 'Inspect viewer can read establishment areas');
SELECT ok(NOT private.inspect_has_active_establishment_role(
 (SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001'),
 (SELECT id FROM public.inspect_establishments WHERE inspect_organisation_id=(SELECT id FROM public.inspect_organisations WHERE workspace_id='b1000000-0000-4000-8000-000000000001')),
 ARRAY['staff']::text[]),
 'Inspect viewer is not granted the staff operational role');
SELECT throws_ok(
 $q$ INSERT INTO public.inspect_areas(inspect_organisation_id,establishment_id,code,name)
    VALUES(current_setting('test.inspect_org_id')::uuid,
           current_setting('test.inspect_establishment_id')::uuid,
           'VIEWER-BLOCKED','Viewer não pode escrever') $q$,
 '42501',NULL,'Inspect viewer cannot create operational structure');
SELECT is((SELECT count(*)::integer FROM public.inspect_food_products
           WHERE product_code='VIEWER-READ-PRODUCT'),1,
          'Inspect viewer can read food product catalogue');
SELECT is((SELECT count(*)::integer FROM public.inspect_suppliers
           WHERE display_name='Fornecedor de teste para leitura Viewer'),1,
          'Inspect viewer can read supplier catalogue');
SELECT throws_ok(
 $q$ INSERT INTO public.inspect_food_products(inspect_organisation_id,establishment_id,name)
    VALUES(current_setting('test.inspect_org_id')::uuid,
           current_setting('test.inspect_establishment_id')::uuid,
           'Produto bloqueado') $q$,
 '42501',NULL,'Inspect viewer cannot create food products');
SELECT throws_ok(
 $q$ INSERT INTO public.inspect_suppliers(inspect_organisation_id,establishment_id,display_name)
    VALUES(current_setting('test.inspect_org_id')::uuid,
           current_setting('test.inspect_establishment_id')::uuid,
           'Fornecedor bloqueado') $q$,
 '42501',NULL,'Inspect viewer cannot create suppliers');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;

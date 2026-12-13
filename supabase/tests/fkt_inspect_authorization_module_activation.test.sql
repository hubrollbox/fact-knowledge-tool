-- Regression coverage for the central Inspect module activation gate.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(6);

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a6500000-0000-4000-8000-000000000001','authenticated','authenticated','inspect-gate-active@example.test','{}'::jsonb,now(),now()),
 ('a6500000-0000-4000-8000-000000000002','authenticated','authenticated','inspect-gate-inactive@example.test','{}'::jsonb,now(),now()),
 ('a6500000-0000-4000-8000-000000000003','authenticated','authenticated','inspect-gate-legacy@example.test','{}'::jsonb,now(),now()),
 ('a6500000-0000-4000-8000-000000000004','authenticated','authenticated','inspect-gate-explicit-off@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES
 ('b6500000-0000-4000-8000-000000000001','a6500000-0000-4000-8000-000000000001','obras','Inspect activo'),
 ('b6500000-0000-4000-8000-000000000002','a6500000-0000-4000-8000-000000000002','obras','Inspect inactivo'),
 ('b6500000-0000-4000-8000-000000000003','a6500000-0000-4000-8000-000000000003','inspect','Inspect legado'),
 ('b6500000-0000-4000-8000-000000000004','a6500000-0000-4000-8000-000000000004','inspect','Inspect explicitamente inactivo');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES
 ('b6500000-0000-4000-8000-000000000001','inspect',true,'a6500000-0000-4000-8000-000000000001'),
 ('b6500000-0000-4000-8000-000000000002','inspect',false,'a6500000-0000-4000-8000-000000000002'),
 ('b6500000-0000-4000-8000-000000000004','inspect',false,'a6500000-0000-4000-8000-000000000004');

SELECT set_config('request.jwt.claim.sub','a6500000-0000-4000-8000-000000000001',true);
INSERT INTO public.inspect_organisations (id,workspace_id,organisation_type,display_name)
VALUES
 ('c6500000-0000-4000-8000-000000000001','b6500000-0000-4000-8000-000000000001','consultant','Org Inspect activa'),
 ('c6500000-0000-4000-8000-000000000002','b6500000-0000-4000-8000-000000000002','consultant','Org Inspect inactiva'),
 ('c6500000-0000-4000-8000-000000000003','b6500000-0000-4000-8000-000000000003','consultant','Org Inspect legado'),
 ('c6500000-0000-4000-8000-000000000004','b6500000-0000-4000-8000-000000000004','consultant','Org Inspect desligada');

SET LOCAL ROLE authenticated;
SELECT ok(
  private.inspect_is_organisation_module_active('c6500000-0000-4000-8000-000000000001'),
  'explicitly active Inspect module is accepted'
);
SELECT ok(
  NOT private.inspect_is_organisation_module_active('c6500000-0000-4000-8000-000000000002'),
  'explicitly inactive Inspect module is denied'
);
SELECT ok(
  NOT private.inspect_is_organisation_module_active('c6500000-0000-4000-8000-000000000003'),
  'legacy workspaces.modulo does not grant Inspect access without workspace_modules'
);
SELECT ok(
  NOT private.inspect_is_organisation_module_active('c6500000-0000-4000-8000-000000000004'),
  'explicit inactive row overrides legacy modulo value'
);

SELECT is_empty(
  $q$
    SELECT p.proname
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='private'
      AND p.proname IN (
        'inspect_has_active_audit_assignment',
        'inspect_has_active_establishment_role',
        'inspect_is_active_establishment_member',
        'inspect_is_audit_module_active',
        'inspect_can_manage_audit_templates'
      )
      AND pg_get_functiondef(p.oid) NOT LIKE '%inspect_is_organisation_module_active%'
  $q$,
  'all operational Inspect authorization helpers delegate to the module gate'
);

SELECT is_empty(
  $q$
    SELECT p.proname
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'private'
      AND p.proname IN (
        'inspect_is_audit_workspace_member',
        'inspect_is_audit_workspace_manager',
        'inspect_can_read_establishment_history'
      )
      AND pg_get_functiondef(p.oid) LIKE '%inspect_is_organisation_module_active%'
  $q$,
  'historical read helpers preserve access for suspended organisations while still requiring an active workspace module'
);

SELECT * FROM finish();
ROLLBACK;

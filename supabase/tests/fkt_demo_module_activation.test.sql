-- Direct module activation is limited to the workspace Owner and the
-- exact prepared Demo workspace. Works remains on the audited Global Admin RPC.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;

INSERT INTO auth.users (id, aud, role, email, created_at, updated_at)
VALUES
  ('f5762000-0000-4000-8000-000000000001','authenticated','authenticated','demo-module-owner@example.test',now(),now()),
  ('f5762000-0000-4000-8000-000000000002','authenticated','authenticated','demo-module-editor@example.test',now(),now()),
  ('f5762000-0000-4000-8000-000000000003','authenticated','authenticated','demo-module-other-owner@example.test',now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id, user_id, modulo, name)
VALUES
  ('f5762000-0000-4000-8000-000000000010','f5762000-0000-4000-8000-000000000001','core','FKT Demo Workspace'),
  ('f5762000-0000-4000-8000-000000000020','f5762000-0000-4000-8000-000000000003','core','Other Workspace');

INSERT INTO public.workspace_members (workspace_id, user_id, role)
VALUES ('f5762000-0000-4000-8000-000000000010','f5762000-0000-4000-8000-000000000002','editor');

SELECT plan(15);

-- Ordinary Owner: Core is allowed, but prepared modules require the trusted
-- Demo metadata and Works is always activated by the audited Global Admin RPC.
SELECT set_config('request.jwt.claim.sub','f5762000-0000-4000-8000-000000000001',true);
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"f5762000-0000-4000-8000-000000000001","app_metadata":{"fkt_demo":false,"fkt_demo_workspace_id":"f5762000-0000-4000-8000-000000000010"}}',
  true
);

SELECT ok(
  NOT private.can_manage_workspace_module('f5762000-0000-4000-8000-000000000010'::uuid, 'obras'),
  'Works activation requires the audited Global Admin path, not direct workspace writes'
);

SELECT ok(
  private.can_manage_workspace_module('f5762000-0000-4000-8000-000000000010'::uuid, 'core'),
  'The workspace Owner can manage the free Core module'
);

SELECT ok(
  NOT private.can_manage_workspace_module('f5762000-0000-4000-8000-000000000010'::uuid, 'inspect'),
  'Ordinary Owners cannot activate Inspect without Demo metadata or Global Admin activation'
);

SELECT ok(
  NOT private.can_manage_workspace_module('f5762000-0000-4000-8000-000000000010'::uuid, 'juridico'),
  'Ordinary Owners cannot activate Lex directly'
);

SELECT ok(
  NOT private.can_manage_workspace_module('f5762000-0000-4000-8000-000000000010'::uuid, 'canil'),
  'Ordinary Owners cannot activate Vet directly'
);

SELECT ok(
  NOT private.can_manage_workspace_module('f5762000-0000-4000-8000-000000000010'::uuid, 'dev'),
  'Ordinary Owners cannot activate Dev directly'
);

-- The Demo Owner may manage prepared preview modules only in the exact Demo
-- workspace assigned in trusted app_metadata.
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"f5762000-0000-4000-8000-000000000001","app_metadata":{"fkt_demo":true,"fkt_demo_workspace_id":"f5762000-0000-4000-8000-000000000010"}}',
  true
);

SELECT ok(
  private.can_manage_workspace_module('f5762000-0000-4000-8000-000000000010'::uuid, 'inspect'),
  'Demo Owner can manage Inspect in its assigned Demo workspace'
);

SELECT ok(
  private.can_manage_workspace_module('f5762000-0000-4000-8000-000000000010'::uuid, 'juridico')
  AND private.can_manage_workspace_module('f5762000-0000-4000-8000-000000000010'::uuid, 'canil')
  AND private.can_manage_workspace_module('f5762000-0000-4000-8000-000000000010'::uuid, 'dev'),
  'Demo Owner can manage other prepared modules in its assigned Demo workspace'
);

SELECT ok(
  NOT private.can_manage_workspace_module('f5762000-0000-4000-8000-000000000020'::uuid, 'inspect'),
  'Demo Owner cannot manage prepared modules in another workspace'
);

-- A Demo Editor has the same metadata but is not the workspace Owner.
SELECT set_config('request.jwt.claim.sub','f5762000-0000-4000-8000-000000000002',true);
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"f5762000-0000-4000-8000-000000000002","app_metadata":{"fkt_demo":true,"fkt_demo_workspace_id":"f5762000-0000-4000-8000-000000000010"}}',
  true
);

SELECT ok(
  NOT private.can_manage_workspace_module('f5762000-0000-4000-8000-000000000010'::uuid, 'inspect'),
  'Demo Editor cannot manage modules despite trusted Demo metadata'
);

SELECT ok(
  NOT private.can_manage_workspace_module('f5762000-0000-4000-8000-000000000010'::uuid, 'unknown'),
  'Unknown module slugs remain denied'
);

SELECT ok(
  NOT has_function_privilege('anon','private.can_manage_workspace_module(uuid,text)','EXECUTE')
  AND has_function_privilege('authenticated','private.can_manage_workspace_module(uuid,text)','EXECUTE'),
  'Only authenticated users can execute the non-sensitive policy helper'
);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='workspace_modules'
    AND policyname='workspace_modules_insert_owner'
    AND with_check LIKE '%can_manage_workspace_module%'),
  'INSERT RLS policy enforces the module activation helper'
);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='workspace_modules'
    AND policyname='workspace_modules_update_owner'
    AND qual LIKE '%can_manage_workspace_module%'
    AND with_check LIKE '%can_manage_workspace_module%'),
  'UPDATE RLS policy enforces the module activation helper on old and new values'
);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='workspace_modules'
    AND policyname='workspace_modules_delete_owner'
    AND qual LIKE '%can_manage_workspace_module%'),
  'DELETE RLS policy enforces the module activation helper'
);

SELECT * FROM finish();
ROLLBACK;

-- Ensure prepared modules cannot be activated outside the isolated Demo workspace.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(13);

SELECT ok(
  NOT private.can_manage_workspace_module('00000000-0000-0000-0000-000000000001'::uuid, 'obras'),
  'Works activation requires the audited Global Admin path, not direct workspace writes'
);

SELECT set_config(
  'request.jwt.claims',
  '{"app_metadata":{"fkt_demo":false,"fkt_demo_workspace_id":"00000000-0000-0000-0000-000000000001"}}',
  true
);

SELECT ok(
  NOT private.can_manage_workspace_module('00000000-0000-0000-0000-000000000001'::uuid, 'inspect'),
  'Ordinary users cannot activate Inspect'
);

SELECT ok(
  NOT private.can_manage_workspace_module('00000000-0000-0000-0000-000000000001'::uuid, 'juridico'),
  'Ordinary users cannot activate Lex'
);

SELECT ok(
  NOT private.can_manage_workspace_module('00000000-0000-0000-0000-000000000001'::uuid, 'canil'),
  'Ordinary users cannot activate Vet'
);

SELECT ok(
  NOT private.can_manage_workspace_module('00000000-0000-0000-0000-000000000001'::uuid, 'dev'),
  'Ordinary users cannot activate Dev'
);

SELECT set_config(
  'request.jwt.claims',
  '{"app_metadata":{"fkt_demo":true,"fkt_demo_workspace_id":"00000000-0000-0000-0000-000000000001"}}',
  true
);

SELECT ok(
  private.can_manage_workspace_module('00000000-0000-0000-0000-000000000001'::uuid, 'inspect'),
  'Demo account can manage Inspect in its assigned Demo workspace'
);

SELECT ok(
  private.can_manage_workspace_module('00000000-0000-0000-0000-000000000001'::uuid, 'juridico')
  AND private.can_manage_workspace_module('00000000-0000-0000-0000-000000000001'::uuid, 'canil')
  AND private.can_manage_workspace_module('00000000-0000-0000-0000-000000000001'::uuid, 'dev'),
  'Demo account can manage the other prepared modules in its assigned Demo workspace'
);

SELECT ok(
  NOT private.can_manage_workspace_module('00000000-0000-0000-0000-000000000002'::uuid, 'inspect'),
  'Demo account cannot manage prepared modules in another workspace'
);

SELECT ok(
  NOT private.can_manage_workspace_module('00000000-0000-0000-0000-000000000001'::uuid, 'unknown'),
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

-- Compliance must remain unavailable to the Global Admin activation path
-- until its MVP and security gates are approved.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(3);

SELECT ok(
  position('compliance' in lower(pg_get_constraintdef(oid))) = 0,
  'workspace_modules rejects the Compliance module slug'
)
FROM pg_constraint
WHERE conrelid = 'public.workspace_modules'::regclass
  AND conname = 'workspace_modules_slug_check';

SELECT ok(
  position('compliance' in lower(pg_get_functiondef(
    'private.fkt_global_admin_activate_module(uuid,text,text)'::regprocedure
  ))) = 0,
  'Global Admin activation RPC does not allow Compliance'
);

SELECT ok(
  position('compliance' in lower(pg_get_functiondef(
    'private.fkt_global_admin_module_workspaces(text)'::regprocedure
  ))) = 0,
  'Global Admin module workspace listing does not expose Compliance activation'
);

SELECT * FROM finish();
ROLLBACK;

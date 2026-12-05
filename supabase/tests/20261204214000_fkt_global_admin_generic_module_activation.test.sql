-- FKT Global Admin — generic manual module activation security contract.
-- Validates function boundaries and grants; does not execute privileged writes.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(9);

SELECT ok(
  to_regprocedure('public.fkt_global_admin_activate_module(uuid,text,text)') IS NOT NULL
  AND to_regprocedure('public.fkt_global_admin_module_workspaces(text)') IS NOT NULL,
  'Public RPC wrappers exist'
);

SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid='private.fkt_global_admin_activate_module(uuid,text,text)'::regprocedure)
  AND (SELECT prosecdef FROM pg_proc WHERE oid='private.fkt_global_admin_module_workspaces(text)'::regprocedure),
  'Private implementation functions use SECURITY DEFINER'
);

SELECT ok(
  NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.fkt_global_admin_activate_module(uuid,text,text)'::regprocedure)
  AND NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.fkt_global_admin_module_workspaces(text)'::regprocedure),
  'Public RPC wrappers use SECURITY INVOKER'
);

SELECT ok(
  has_function_privilege('authenticated','public.fkt_global_admin_activate_module(uuid,text,text)','EXECUTE')
  AND has_function_privilege('authenticated','public.fkt_global_admin_module_workspaces(text)','EXECUTE'),
  'Authenticated role can invoke wrappers subject to global-admin checks'
);

SELECT ok(
  NOT has_function_privilege('anon','public.fkt_global_admin_activate_module(uuid,text,text)','EXECUTE')
  AND NOT has_function_privilege('anon','public.fkt_global_admin_module_workspaces(text)','EXECUTE')
  AND NOT has_function_privilege('public','public.fkt_global_admin_activate_module(uuid,text,text)','EXECUTE')
  AND NOT has_function_privilege('public','public.fkt_global_admin_module_workspaces(text)','EXECUTE'),
  'Anonymous and PUBLIC roles cannot invoke wrappers'
);

SELECT ok(
  position('private.is_fkt_global_admin()' in pg_get_functiondef('private.fkt_global_admin_activate_module(uuid,text,text)'::regprocedure)) > 0
  AND position('private.is_fkt_global_admin()' in pg_get_functiondef('private.fkt_global_admin_module_workspaces(text)'::regprocedure)) > 0,
  'Both private functions enforce Global Admin authorization'
);

SELECT ok(
  position('fkt_global_admin_module_audit' in pg_get_functiondef('private.fkt_global_admin_activate_module(uuid,text,text)'::regprocedure)) > 0,
  'Activation writes an audit record'
);

SELECT ok(
  position('workspace_module_onboarding' in pg_get_functiondef('private.fkt_global_admin_activate_module(uuid,text,text)'::regprocedure)) > 0,
  'Activation initialises module onboarding'
);

SELECT * FROM finish();
ROLLBACK;

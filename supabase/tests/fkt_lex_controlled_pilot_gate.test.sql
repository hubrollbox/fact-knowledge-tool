-- Lex pilot is evaluation-only until all authenticated security gates are signed off.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(4);

SELECT ok(
  position('WHEN _module_slug = ''juridico'' THEN false' in pg_get_functiondef('private.workspace_module_is_active(uuid,text)'::regprocedure)) > 0,
  'The central workspace entitlement predicate denies Lex access'
);

SELECT ok(
  position('IF _module_slug = ''juridico''' in pg_get_functiondef('private.fkt_global_admin_activate_module(uuid,text,text)'::regprocedure)) > 0,
  'Global Admin direct activation is blocked for Lex until the gate is lifted'
);

SELECT ok(
  position('_request.module_slug <> ''juridico''' in pg_get_functiondef('public.fkt_global_admin_process_module_activation_request(uuid,text,text)'::regprocedure)) > 0,
  'Approving a Lex evaluation request does not call the module activation function'
);

SELECT ok(
  position('não foi activado' in lower(pg_get_functiondef('public.fkt_global_admin_process_module_activation_request(uuid,text,text)'::regprocedure))) > 0,
  'The evaluation decision records that approval does not grant module access'
);

SELECT * FROM finish();
ROLLBACK;

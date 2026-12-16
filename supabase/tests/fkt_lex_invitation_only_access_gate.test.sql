-- Lex evaluation approval must never grant workspace entitlement.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(5);

SELECT ok(
  NOT private.workspace_module_is_active(gen_random_uuid(), 'juridico'),
  'Lex entitlement remains false even when an arbitrary workspace id is supplied'
);

SELECT ok(
  position('WHEN _module_slug = ''juridico'' THEN false' IN
    pg_get_functiondef('private.workspace_module_is_active(uuid,text)'::regprocedure)) > 0,
  'The central module entitlement predicate explicitly denies Lex'
);

SELECT ok(
  position('IF _module_slug = ''juridico''' IN
    pg_get_functiondef('private.fkt_global_admin_activate_module(uuid,text,text)'::regprocedure)) > 0,
  'Global Admin direct activation is blocked for Lex'
);

SELECT ok(
  position('_request.module_slug <> ''juridico''' IN
    pg_get_functiondef('public.fkt_global_admin_process_module_activation_request(uuid,text,text)'::regprocedure)) > 0,
  'Approving a Lex evaluation request does not call the module activation function'
);

SELECT ok(
  position('NÃO foi activado' IN
    pg_get_functiondef('public.fkt_global_admin_process_module_activation_request(uuid,text,text)'::regprocedure)) > 0,
  'The approval audit note explicitly states that no Lex access was granted'
);

SELECT * FROM finish();
ROLLBACK;

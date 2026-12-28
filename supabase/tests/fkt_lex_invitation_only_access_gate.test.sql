-- FKT Jurídico may be enabled only by Global Admin in selected workspaces.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(10);

SELECT ok(
  NOT private.workspace_module_is_active(gen_random_uuid(), 'juridico'),
  'Lex is inactive when no workspace activation row exists'
);

SELECT ok(
  position('FROM public.workspace_modules wm' IN
    pg_get_functiondef('private.workspace_module_is_active(uuid,text)'::regprocedure)) > 0
  AND position('WHEN _module_slug = ''juridico'' THEN false' IN
    pg_get_functiondef('private.workspace_module_is_active(uuid,text)'::regprocedure)) = 0,
  'The central entitlement predicate uses workspace activation for Lex'
);

SELECT ok(
  position('IF _module_slug = ''juridico''' IN
    pg_get_functiondef('private.fkt_global_admin_activate_module(uuid,text,text)'::regprocedure)) = 0
  AND position('private.is_fkt_global_admin()' IN
    pg_get_functiondef('private.fkt_global_admin_activate_module(uuid,text,text)'::regprocedure)) > 0,
  'Only Global Admin can activate Lex; there is no Lex-specific activation block'
);

SELECT ok(
  position('workspace_module_is_active' IN
    pg_get_functiondef('private.workspace_module_access_allowed(uuid,text)'::regprocedure)) > 0,
  'The RLS module gate delegates to the central workspace entitlement predicate'
);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='juridico_clientes'
    AND policyname='fkt_module_access_gate' AND permissive='RESTRICTIVE'),
  'Lex client records have a restrictive module activation gate'
);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='juridico_conflito_pesquisas'
    AND policyname='fkt_module_access_gate' AND permissive='RESTRICTIVE'),
  'Lex conflict-search records have a restrictive module activation gate'
);

SELECT ok(
  position('_module_slug <> ''juridico'' AND EXISTS' IN
    pg_get_functiondef('public.fkt_request_module_activation(uuid,text,text)'::regprocedure)) > 0,
  'An old Lex activation row does not prevent an Owner from requesting an evaluation'
);

SELECT ok(
  position('_request.module_slug <> ''juridico''' IN
    pg_get_functiondef('public.fkt_global_admin_process_module_activation_request(uuid,text,text)'::regprocedure)) > 0,
  'Approving a public evaluation request does not automatically activate Lex'
);

SELECT ok(
  position('NÃO foi activado' IN
    pg_get_functiondef('public.fkt_global_admin_process_module_activation_request(uuid,text,text)'::regprocedure)) > 0,
  'Evaluation approval audit explicitly states that no Lex access was granted'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM public.fkt_support_faq
    WHERE module = 'lex'
      AND answer ILIKE '%elegível para activação de piloto%'
  ),
  'The published Lex FAQ does not claim that public evaluation approval grants access'
);

SELECT * FROM finish();
ROLLBACK;

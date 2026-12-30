-- FKT Jurídico is enabled only by an explicit Global Admin test activation.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,created_at,updated_at)
VALUES ('a2816000-0000-4000-8000-000000000001','authenticated','authenticated','lex-gate-owner@example.test',now(),now());

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('b2816000-0000-4000-8000-000000000001','a2816000-0000-4000-8000-000000000001','juridico','Lex controlled activation test');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES ('b2816000-0000-4000-8000-000000000001','juridico',true,'a2816000-0000-4000-8000-000000000001');
INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES ('b2816000-0000-4000-8000-000000000001','a2816000-0000-4000-8000-000000000001','owner')
ON CONFLICT (workspace_id,user_id) DO NOTHING;

SELECT plan(15);

SELECT ok(
  NOT private.workspace_module_is_active(gen_random_uuid(), 'juridico'),
  'Lex is inactive when no workspace activation row exists'
);

SELECT ok(
  NOT private.workspace_module_is_active('b2816000-0000-4000-8000-000000000001','juridico'),
  'A historical active workspace_modules row does not grant Lex access'
);

INSERT INTO public.fkt_global_admin_module_audit
  (workspace_id,module_slug,action,actor_user_id,note)
VALUES
  ('b2816000-0000-4000-8000-000000000001','juridico','activated',
   'a2816000-0000-4000-8000-000000000001',NULL);

SELECT ok(
  NOT private.workspace_module_is_active('b2816000-0000-4000-8000-000000000001','juridico'),
  'A legacy activation audit without the controlled-test marker does not grant Lex access'
);

INSERT INTO public.fkt_global_admin_module_audit
  (workspace_id,module_slug,action,actor_user_id,note)
VALUES
  ('b2816000-0000-4000-8000-000000000001','juridico','activated',
   'a2816000-0000-4000-8000-000000000001','FKT Lex controlled test activation v1 — CI fixture');

SELECT ok(
  private.workspace_module_is_active('b2816000-0000-4000-8000-000000000001','juridico'),
  'The explicit controlled-test audit marker enables Lex for that workspace'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a2816000-0000-4000-8000-000000000001',true);
SELECT results_eq(
  $q$ SELECT module_slug FROM public.fkt_workspace_active_modules('b2816000-0000-4000-8000-000000000001') $q$,
  ARRAY['juridico'],
  'The client module list exposes Lex after an explicit controlled activation'
);
RESET ROLE;

SELECT ok(
  position('FKT Lex controlled test activation v1' IN
    pg_get_functiondef('private.fkt_global_admin_activate_module(uuid,text,text)'::regprocedure)) > 0
  AND position('private.is_fkt_global_admin()' IN
    pg_get_functiondef('private.fkt_global_admin_activate_module(uuid,text,text)'::regprocedure)) > 0
  AND position('IF _module_slug = ''juridico''' IN
    pg_get_functiondef('private.fkt_global_admin_activate_module(uuid,text,text)'::regprocedure)) = 0,
  'Only Global Admin can grant the controlled-test marker; Lex has no separate activation denial'
);

SELECT ok(
  position('private.workspace_module_is_active(w.id,_module_slug)' IN
    pg_get_functiondef('private.fkt_global_admin_module_workspaces(text)'::regprocedure)) > 0,
  'The Global Admin workspace picker reports effective access, not historical active rows'
);

SELECT ok(
  to_regprocedure('public.fkt_workspace_active_modules(uuid)') IS NOT NULL
  AND position('workspace_can_read' IN
    pg_get_functiondef('public.fkt_workspace_active_modules(uuid)'::regprocedure)) > 0
  AND position('workspace_module_access_allowed' IN
    pg_get_functiondef('public.fkt_workspace_active_modules(uuid)'::regprocedure)) > 0,
  'The client module list checks workspace membership and effective module entitlement'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a2816000-0000-4000-8000-000000000001',true);
SELECT is_empty(
  $q$ SELECT module_slug FROM public.fkt_workspace_active_modules('b2816000-0000-4000-8000-000000000001') $q$,
  'The client module list excludes historical Lex activation without a controlled marker'
);
RESET ROLE;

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
    pg_get_functiondef('public.fkt_global_admin_process_module_activation_request(uuid,text,text)'::regprocedure)) > 0
  AND position('NÃO foi activado' IN
    pg_get_functiondef('public.fkt_global_admin_process_module_activation_request(uuid,text,text)'::regprocedure)) > 0,
  'Public evaluation approval does not automatically activate Lex or grant access'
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

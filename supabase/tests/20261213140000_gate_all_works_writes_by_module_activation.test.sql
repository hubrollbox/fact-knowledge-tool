-- Regression for the central Works write-entitlement gate.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a7410000-0000-4000-8000-000000000001','authenticated','authenticated','works-write-active@example.test','{}'::jsonb,now(),now()),
 ('a7410000-0000-4000-8000-000000000002','authenticated','authenticated','works-write-inactive@example.test','{}'::jsonb,now(),now()),
 ('a7410000-0000-4000-8000-000000000003','authenticated','authenticated','works-write-viewer@example.test','{}'::jsonb,now(),now());

UPDATE public.fkt_account_approvals
SET status='approved', reviewed_at=clock_timestamp(), reviewed_by=user_id,
    review_note='Aprovação da fixture de teste'
WHERE status='pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE 'works-write-%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES
 ('b7410000-0000-4000-8000-000000000001','a7410000-0000-4000-8000-000000000001','obras','Works write active'),
 ('b7410000-0000-4000-8000-000000000002','a7410000-0000-4000-8000-000000000002','obras','Works write inactive');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES
 ('b7410000-0000-4000-8000-000000000001','obras',true,'a7410000-0000-4000-8000-000000000001'),
 ('b7410000-0000-4000-8000-000000000002','obras',false,'a7410000-0000-4000-8000-000000000002');

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES ('b7410000-0000-4000-8000-000000000002','a7410000-0000-4000-8000-000000000003','viewer');

SELECT plan(13);

SELECT diag('private.obras_can_write=' || coalesce(pg_get_functiondef('private.obras_can_write(uuid)'::regprocedure),'NULL'));
SELECT diag('public.obras_can_write=' || coalesce(pg_get_functiondef('public.obras_can_write(uuid)'::regprocedure),'NULL'));
SELECT ok(
  EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='private' AND p.proname='obras_can_write' AND p.prosrc LIKE '%workspace_module_is_active%' AND p.prosrc LIKE '%obras%'),
  'Canonical Works write helper requires active module entitlement'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='obras_can_write' AND p.prosrc LIKE '%private.obras_can_write%'),
  'Legacy public Works write helper delegates to the canonical gate'
);
SELECT ok(
  has_function_privilege('authenticated','private.obras_can_write(uuid)','EXECUTE')
  AND NOT has_function_privilege('anon','private.obras_can_write(uuid)','EXECUTE'),
  'Canonical Works write helper is not executable by anon or PUBLIC'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7410000-0000-4000-8000-000000000001',true);
SELECT ok(private.obras_can_write('b7410000-0000-4000-8000-000000000001'),
  'Approved Owner can write while Works is active');
SELECT ok(public.obras_can_write('b7410000-0000-4000-8000-000000000001'),
  'Compatibility helper allows active Works writes');

SELECT set_config('request.jwt.claim.sub','a7410000-0000-4000-8000-000000000002',true);
SELECT diag('inactive: approved=' || coalesce(private.fkt_account_is_approved()::text,'NULL') || ', module=' || coalesce(private.workspace_module_is_active('b7410000-0000-4000-8000-000000000002','obras')::text,'NULL') || ', workspace_write=' || coalesce(private.workspace_can_write('b7410000-0000-4000-8000-000000000002')::text,'NULL') || ', obras_write=' || coalesce(private.obras_can_write('b7410000-0000-4000-8000-000000000002')::text,'NULL'));
SELECT ok(NOT private.obras_can_write('b7410000-0000-4000-8000-000000000002'),
  'Approved Owner cannot write while Works is inactive');
SELECT ok(NOT public.obras_can_write('b7410000-0000-4000-8000-000000000002'),
  'Compatibility helper also blocks inactive Works writes');

SELECT set_config('request.jwt.claim.sub','a7410000-0000-4000-8000-000000000003',true);
SELECT ok(NOT private.obras_can_write('b7410000-0000-4000-8000-000000000002'),
  'Viewer cannot write even when the workspace membership exists');

RESET ROLE;

SELECT ok(
  position('obras_can_write' IN coalesce((SELECT with_check FROM pg_policies
    WHERE schemaname='public' AND tablename='obras_actividades' AND policyname='obras_actividades_insert'),'')) > 0
  AND position('obras_can_write' IN coalesce((SELECT with_check FROM pg_policies
    WHERE schemaname='public' AND tablename='obras_ocorrencia_analises' AND policyname='obras_ocorrencia_analises_insert'),'')) > 0
  AND position('obras_can_write' IN coalesce((SELECT with_check FROM pg_policies
    WHERE schemaname='public' AND tablename='obras_acoes_comentarios' AND policyname='obras_acoes_comentarios_insert'),'')) > 0,
  'Activities, occurrence analysis and action comments use the central write helper'
);
SELECT ok(
  position('obras_can_write' IN coalesce((SELECT with_check FROM pg_policies
    WHERE schemaname='public' AND tablename='obras_formularios' AND policyname='obras_formularios_insert'),'')) > 0
  AND position('obras_can_write' IN pg_get_functiondef('private_works_forms.obras_publicar_formulario_privileged(uuid,jsonb)'::regprocedure)) > 0
  AND position('obras_can_write' IN pg_get_functiondef('private_works_forms.obras_criar_formulario_resposta_privileged(uuid,uuid,uuid,uuid)'::regprocedure)) > 0
  AND position('obras_can_write' IN pg_get_functiondef('private_works_forms.obras_concluir_formulario_resposta_privileged(uuid)'::regprocedure)) > 0,
  'Dynamic form writes and privileged RPCs use the central write helper'
);
SELECT ok(
  position('obras_can_write' IN coalesce((SELECT with_check FROM pg_policies
    WHERE schemaname='storage' AND tablename='objects' AND policyname='obras_fotos_storage_insert'),'')) > 0
  AND position('obras_campo_pode_carregar_foto' IN coalesce((SELECT with_check FROM pg_policies
    WHERE schemaname='storage' AND tablename='objects' AND policyname='obras_fotos_storage_insert'),'')) > 0,
  'Office and Campo photo uploads retain their respective active-module checks'
);
SELECT ok(
  position('workspace_module_is_active' IN pg_get_functiondef('public.obras_campo_registar_fotografia(uuid,uuid,uuid,uuid,text,uuid,text,timestamptz,double precision,double precision)'::regprocedure)) > 0,
  'Campo photo registration independently requires active Works'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_trigger t
    JOIN pg_class c ON c.oid=t.tgrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public'
      AND c.relname='obras_acoes_anexos'
      AND t.tgname='works_action_attachment_entitlement_guard'
      AND NOT t.tgisinternal
  )
  AND EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='private'
      AND p.proname='works_assert_active_attachment_write'
      AND p.prosrc LIKE '%workspace_module_is_active%'
      AND p.prosrc LIKE '%fkt_account_is_approved%'
      AND p.prosrc LIKE '%workspace_members%'
  ),
  'Service-role action attachment writes recheck approval, role and active Works inside the database'
);

SELECT * FROM finish();
ROLLBACK;

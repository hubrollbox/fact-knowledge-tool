-- Regression: all Works operational reads and writes require an active Works module.
-- Fixtures are isolated in a transaction and rolled back.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a7400000-0000-4000-8000-000000000001','authenticated','authenticated','works-gate-active@example.test','{}'::jsonb,now(),now()),
 ('a7400000-0000-4000-8000-000000000002','authenticated','authenticated','works-gate-inactive-owner@example.test','{}'::jsonb,now(),now()),
 ('a7400000-0000-4000-8000-000000000003','authenticated','authenticated','works-gate-inactive-member@example.test','{}'::jsonb,now(),now()),
 ('a7400000-0000-4000-8000-000000000004','authenticated','authenticated','works-gate-unrelated@example.test','{}'::jsonb,now(),now());

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES
 ('b7400000-0000-4000-8000-000000000001','a7400000-0000-4000-8000-000000000001','obras','Works active'),
 ('b7400000-0000-4000-8000-000000000002','a7400000-0000-4000-8000-000000000002','obras','Works inactive');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES
 ('b7400000-0000-4000-8000-000000000001','obras',true,'a7400000-0000-4000-8000-000000000001'),
 ('b7400000-0000-4000-8000-000000000002','obras',false,'a7400000-0000-4000-8000-000000000002');

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES ('b7400000-0000-4000-8000-000000000002','a7400000-0000-4000-8000-000000000003','viewer');

INSERT INTO public.obras (id,workspace_id,nome)
VALUES
 ('c7400000-0000-4000-8000-000000000001','b7400000-0000-4000-8000-000000000001','Obra activa'),
 ('c7400000-0000-4000-8000-000000000002','b7400000-0000-4000-8000-000000000002','Obra inactiva');

INSERT INTO public.obras_visitas (id,obra_id,workspace_id,data_visita)
VALUES
 ('d7400000-0000-4000-8000-000000000001','c7400000-0000-4000-8000-000000000001','b7400000-0000-4000-8000-000000000001',current_date),
 ('d7400000-0000-4000-8000-000000000002','c7400000-0000-4000-8000-000000000002','b7400000-0000-4000-8000-000000000002',current_date);

SELECT plan(15);

SELECT ok(
  position('workspace_module_is_active' IN pg_get_functiondef('private.obras_can_read(uuid)'::regprocedure)) > 0,
  'Works read helper requires module activation'
);
SELECT ok(
  position('workspace_module_is_active' IN pg_get_functiondef('private.obras_can_write(uuid)'::regprocedure)) > 0,
  'Works write helper requires module activation'
);
SELECT ok(
  has_function_privilege('authenticated','private.obras_can_read(uuid)','EXECUTE')
  AND NOT has_function_privilege('anon','private.obras_can_read(uuid)','EXECUTE')
  AND has_function_privilege('authenticated','private.obras_can_write(uuid)','EXECUTE')
  AND NOT has_function_privilege('anon','private.obras_can_write(uuid)','EXECUTE'),
  'Only authenticated sessions can execute the Works access helpers'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7400000-0000-4000-8000-000000000001',true);
SELECT ok(private.obras_can_read('b7400000-0000-4000-8000-000000000001'), 'Owner can read while Works is active');
SELECT ok(private.obras_can_write('b7400000-0000-4000-8000-000000000001'), 'Owner can write while Works is active');
SELECT is((SELECT count(*)::integer FROM public.obras WHERE workspace_id='b7400000-0000-4000-8000-000000000001'),1,'Owner reads active Works projects');
SELECT is((SELECT count(*)::integer FROM public.obras_visitas WHERE workspace_id='b7400000-0000-4000-8000-000000000001'),1,'Owner reads active Works visits');
SELECT lives_ok(
  $test$UPDATE public.obras_visitas SET data_visita=current_date + 1 WHERE id='d7400000-0000-4000-8000-000000000001'$test$,
  'Owner can update an active Works visit'
);

SELECT set_config('request.jwt.claim.sub','a7400000-0000-4000-8000-000000000002',true);
SELECT ok(NOT private.obras_can_read('b7400000-0000-4000-8000-000000000002'), 'Owner cannot read while Works is inactive');
SELECT ok(NOT private.obras_can_write('b7400000-0000-4000-8000-000000000002'), 'Owner cannot write while Works is inactive');
SELECT is((SELECT count(*)::integer FROM public.obras WHERE workspace_id='b7400000-0000-4000-8000-000000000002'),0,'Owner cannot read inactive Works projects');
SELECT is((SELECT count(*)::integer FROM public.obras_visitas WHERE workspace_id='b7400000-0000-4000-8000-000000000002'),0,'Owner cannot read inactive Works visits');
SELECT throws_ok(
  $test$INSERT INTO public.obras_visitas (id,obra_id,workspace_id,data_visita) VALUES ('d7400000-0000-4000-8000-000000000003','c7400000-0000-4000-8000-000000000002','b7400000-0000-4000-8000-000000000002',current_date)$test$,
  '42501', NULL,
  'Owner cannot create visits while Works is inactive'
);

SELECT set_config('request.jwt.claim.sub','a7400000-0000-4000-8000-000000000003',true);
SELECT is((SELECT count(*)::integer FROM public.obras WHERE workspace_id='b7400000-0000-4000-8000-000000000002'),0,'Workspace member cannot read inactive Works projects');
SELECT is((SELECT count(*)::integer FROM public.obras_visitas WHERE workspace_id='b7400000-0000-4000-8000-000000000002'),0,'Workspace member cannot read inactive Works visits');

RESET ROLE;
SELECT ok(
  position('workspace_module_is_active' IN coalesce((SELECT qual FROM pg_policies WHERE schemaname='public' AND tablename='obras' AND policyname='obras_select'),'')) = 0
  AND position('private.obras_can_read' IN coalesce((SELECT qual FROM pg_policies WHERE schemaname='public' AND tablename='obras' AND policyname='obras_select'),'')) > 0,
  'Projects policy delegates module gating to the canonical Works helper'
);

SELECT * FROM finish();
ROLLBACK;

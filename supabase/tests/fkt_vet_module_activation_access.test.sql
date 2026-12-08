-- Behavioural regression test: Vet workspace members cannot read animal records without an active Vet module.
-- All fixtures are isolated in this transaction and rolled back.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at) VALUES
 ('a7120000-0000-4000-8000-000000000001','authenticated','authenticated','vet-module-owner@example.test','{}'::jsonb,now(),now()),
 ('a7120000-0000-4000-8000-000000000002','authenticated','authenticated','vet-module-viewer@example.test','{}'::jsonb,now(),now());

INSERT INTO public.workspaces (id,user_id,modulo,name) VALUES
 ('b7120000-0000-4000-8000-000000000001','a7120000-0000-4000-8000-000000000001','core','Vet module access test');

INSERT INTO public.workspace_members (workspace_id,user_id,role) VALUES
 ('b7120000-0000-4000-8000-000000000001','a7120000-0000-4000-8000-000000000002','viewer');

INSERT INTO public.canil_animais (id,workspace_id,nome) VALUES
 ('c7120000-0000-4000-8000-000000000001','b7120000-0000-4000-8000-000000000001','Animal de teste');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active)
VALUES ('b7120000-0000-4000-8000-000000000001','canil',false);

SELECT plan(3);

SELECT is(
  (SELECT count(*)::integer FROM pg_policies
   WHERE schemaname='public'
     AND tablename IN ('canil_animais','canil_registos_clinicos','canil_ninhadas','canil_cachorros','canil_reservas')
     AND cmd='SELECT'
     AND qual LIKE '%workspace_module_is_active%'),
  5,
  'All five Vet record SELECT policies require active module access'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7120000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a7120000-0000-4000-8000-000000000002","role":"authenticated"}',true);
SELECT is(
  (SELECT count(*)::integer FROM public.canil_animais
   WHERE id='c7120000-0000-4000-8000-000000000001'),
  0,
  'A workspace viewer cannot read animal records while Vet is inactive'
);
RESET ROLE;

UPDATE public.workspace_modules
SET is_active=true,updated_at=now()
WHERE workspace_id='b7120000-0000-4000-8000-000000000001'
  AND module_slug='canil';

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7120000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a7120000-0000-4000-8000-000000000002","role":"authenticated"}',true);
SELECT is(
  (SELECT count(*)::integer FROM public.canil_animais
   WHERE id='c7120000-0000-4000-8000-000000000001'),
  1,
  'A workspace viewer can read animal records when Vet is active'
);
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;

-- Ordinary workspace members cannot activate Works through RPC or direct table writes.
-- Existing active modules remain selectable as personal preferences.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(12);

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('c7400000-0000-4000-8000-000000000001','authenticated','authenticated','works-gate-owner@example.test','{}'::jsonb,now(),now()),
 ('c7400000-0000-4000-8000-000000000002','authenticated','authenticated','works-gate-admin@example.test','{}'::jsonb,now(),now()),
 ('c7400000-0000-4000-8000-000000000003','authenticated','authenticated','works-gate-editor@example.test','{}'::jsonb,now(),now());

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('d7400000-0000-4000-8000-000000000001',
        'c7400000-0000-4000-8000-000000000001','core','Works activation gate');

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES
 ('d7400000-0000-4000-8000-000000000001','c7400000-0000-4000-8000-000000000002','admin'),
 ('d7400000-0000-4000-8000-000000000001','c7400000-0000-4000-8000-000000000003','editor');

SELECT ok(
  NOT private.can_manage_workspace_module(
    'd7400000-0000-4000-8000-000000000001'::uuid, 'obras'
  ),
  'Works is never manageable through the ordinary workspace RLS helper'
);

SELECT ok(
  NOT has_table_privilege('authenticated','public.workspace_modules','UPDATE')
  AND NOT has_table_privilege('authenticated','public.workspace_modules','DELETE'),
  'Authenticated members have no direct UPDATE or DELETE privilege on module activations'
);

SET LOCAL ROLE authenticated;

SELECT set_config('request.jwt.claim.sub','c7400000-0000-4000-8000-000000000001',true);
SELECT throws_ok(
  $$INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
    VALUES ('d7400000-0000-4000-8000-000000000001','obras',true,'c7400000-0000-4000-8000-000000000001')$$,
  '42501', NULL,
  'Workspace owner cannot activate Works through direct INSERT'
);
SELECT throws_ok(
  $$test$SELECT public.select_workspace_module('d7400000-0000-4000-8000-000000000001','obras')$test$$,
  '42501', NULL,
  'Workspace owner cannot activate Works through the selection RPC'
);

SELECT set_config('request.jwt.claim.sub','c7400000-0000-4000-8000-000000000002',true);
SELECT throws_ok(
  $$INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
    VALUES ('d7400000-0000-4000-8000-000000000001','obras',true,'c7400000-0000-4000-8000-000000000002')$$,
  '42501', NULL,
  'Workspace admin cannot activate Works through direct INSERT'
);
SELECT throws_ok(
  $$SELECT public.select_workspace_module('d7400000-0000-4000-8000-000000000001','obras')$$,
  '42501', NULL,
  'Workspace admin cannot activate Works through the selection RPC'
);

SELECT set_config('request.jwt.claim.sub','c7400000-0000-4000-8000-000000000003',true);
SELECT throws_ok(
  $$INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
    VALUES ('d7400000-0000-4000-8000-000000000001','obras',true,'c7400000-0000-4000-8000-000000000003')$$,
  '42501', NULL,
  'Workspace editor cannot activate Works through direct INSERT'
);
SELECT throws_ok(
  $$SELECT public.select_workspace_module('d7400000-0000-4000-8000-000000000001','obras')$$,
  '42501', NULL,
  'Workspace editor cannot activate Works through the selection RPC'
);

RESET ROLE;

-- Prove that the existing audited Global Admin path still activates Works.
INSERT INTO public.fkt_global_admins (user_id,created_by,note)
VALUES ('c7400000-0000-4000-8000-000000000002',
        'c7400000-0000-4000-8000-000000000002','Works activation gate test');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c7400000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"c7400000-0000-4000-8000-000000000002","role":"authenticated"}',true);
SELECT lives_ok(
  $test$SELECT public.fkt_global_admin_activate_module(
    'd7400000-0000-4000-8000-000000000001','obras','activação de teste'
  )$test$,
  'Global Admin can activate Works through the audited RPC'
);
SELECT is(
  (SELECT count(*)::integer FROM public.fkt_global_admin_module_audit
   WHERE workspace_id='d7400000-0000-4000-8000-000000000001'
     AND module_slug='obras'
     AND actor_user_id='c7400000-0000-4000-8000-000000000002'
     AND action='activated'),
  1,
  'Global Admin activation records the actor in the audit log'
);

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c7400000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"c7400000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT lives_ok(
  $SELECT public.select_workspace_module('d7400000-0000-4000-8000-000000000001','obras')$,
  'Workspace owner can select Works after privileged activation'
);
SELECT is(
  (SELECT active_module_slug FROM public.user_workspace_preferences
   WHERE workspace_id='d7400000-0000-4000-8000-000000000001'
     AND user_id='c7400000-0000-4000-8000-000000000001'),
  'obras',
  'Selecting an active module only updates the member preference'
);

SELECT * FROM finish();
ROLLBACK;

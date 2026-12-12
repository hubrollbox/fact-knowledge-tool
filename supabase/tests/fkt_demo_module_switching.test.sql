-- Demo module switching through the real workspace RPC.
-- The Demo provisioner pre-activates the prepared modules; members should be
-- able to switch among active modules, but not activate an inactive one.

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(5);

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a7400000-0000-4000-8000-000000000001','authenticated','authenticated','demo-switch-owner@example.test','{}'::jsonb,now(),now()),
 ('a7400000-0000-4000-8000-000000000002','authenticated','authenticated','demo-switch-viewer@example.test','{}'::jsonb,now(),now()),
 ('a7400000-0000-4000-8000-000000000003','authenticated','authenticated','demo-switch-other-owner@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES
 ('b7400000-0000-4000-8000-000000000001','a7400000-0000-4000-8000-000000000001','obras','Demo switch workspace'),
 ('b7400000-0000-4000-8000-000000000002','a7400000-0000-4000-8000-000000000003','obras','Other workspace');

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES
 ('b7400000-0000-4000-8000-000000000001','a7400000-0000-4000-8000-000000000002','viewer');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES
 ('b7400000-0000-4000-8000-000000000001','obras',true,'a7400000-0000-4000-8000-000000000001'),
 ('b7400000-0000-4000-8000-000000000001','inspect',true,'a7400000-0000-4000-8000-000000000001'),
 ('b7400000-0000-4000-8000-000000000001','juridico',true,'a7400000-0000-4000-8000-000000000001'),
 ('b7400000-0000-4000-8000-000000000001','canil',true,'a7400000-0000-4000-8000-000000000001'),
 ('b7400000-0000-4000-8000-000000000001','compliance',false,'a7400000-0000-4000-8000-000000000001');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a7400000-0000-4000-8000-000000000002',true);

SELECT lives_ok(
  $$SELECT public.select_workspace_module('b7400000-0000-4000-8000-000000000001','inspect')$$,
  'Workspace viewer can select a prepared module that is already active'
);

SELECT is(
  (SELECT active_module_slug FROM public.user_workspace_preferences
   WHERE workspace_id='b7400000-0000-4000-8000-000000000001'
     AND user_id='a7400000-0000-4000-8000-000000000002'),
  'inspect',
  'Module preference is persisted for the current member'
);

SELECT throws_ok(
  $$SELECT public.select_workspace_module('b7400000-0000-4000-8000-000000000001','compliance')$$,
  '23514', NULL,
  'Viewer cannot select a valid module that is inactive in this workspace'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM public.workspace_modules
    WHERE workspace_id='b7400000-0000-4000-8000-000000000001'
      AND module_slug='compliance' AND is_active
  ),
  'Saving a module preference does not activate that module'
);

SELECT throws_ok(
  $$SELECT public.select_workspace_module('b7400000-0000-4000-8000-000000000002','obras')$$,
  '42501', NULL,
  'Member cannot switch modules in a workspace without membership'
);

SELECT * FROM finish();
ROLLBACK;

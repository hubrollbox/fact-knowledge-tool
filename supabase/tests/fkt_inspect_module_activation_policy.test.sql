-- Inspect organisation creation follows explicit module activation,
-- while preserving legacy workspaces that predate workspace_modules.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(2);

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a6400000-0000-4000-8000-000000000001','authenticated','authenticated','inspect-module-active@example.test','{}'::jsonb,now(),now()),
 ('a6400000-0000-4000-8000-000000000002','authenticated','authenticated','inspect-module-inactive@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES
 ('b6400000-0000-4000-8000-000000000001','a6400000-0000-4000-8000-000000000001','obras','Works + Inspect activo'),
 ('b6400000-0000-4000-8000-000000000002','a6400000-0000-4000-8000-000000000002','obras','Works + Inspect inactivo');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active,activated_by)
VALUES
 ('b6400000-0000-4000-8000-000000000001','inspect',true,'a6400000-0000-4000-8000-000000000001'),
 ('b6400000-0000-4000-8000-000000000002','inspect',false,'a6400000-0000-4000-8000-000000000002');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a6400000-0000-4000-8000-000000000001',true);
SELECT lives_ok(
 $test$INSERT INTO public.inspect_organisations (workspace_id,organisation_type,display_name)
   VALUES ('b6400000-0000-4000-8000-000000000001','consultant','Organização Works + Inspect')$test$,
 'Owner cria organização quando Inspect está explicitamente activo'
);

SELECT set_config('request.jwt.claim.sub','a6400000-0000-4000-8000-000000000002',true);
SELECT throws_ok(
 $test$INSERT INTO public.inspect_organisations (workspace_id,organisation_type,display_name)
   VALUES ('b6400000-0000-4000-8000-000000000002','consultant','Organização Inspect inactiva')$test$,
 '42501', NULL,
 'Owner não cria organização quando Inspect está explicitamente inactivo'
);

SELECT * FROM finish();
ROLLBACK;

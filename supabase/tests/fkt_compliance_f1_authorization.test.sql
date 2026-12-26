-- FKT Compliance F1: authenticated role and workspace isolation behavior.
-- Local/CI fixtures only; all changes are rolled back.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a9330000-0000-4000-8000-000000000001','authenticated','authenticated','compliance-f1-owner-a@example.test','{}'::jsonb,now(),now()),
 ('a9330000-0000-4000-8000-000000000002','authenticated','authenticated','compliance-f1-editor-a@example.test','{}'::jsonb,now(),now()),
 ('a9330000-0000-4000-8000-000000000003','authenticated','authenticated','compliance-f1-viewer-a@example.test','{}'::jsonb,now(),now()),
 ('a9330000-0000-4000-8000-000000000004','authenticated','authenticated','compliance-f1-owner-b@example.test','{}'::jsonb,now(),now()),
 ('a9330000-0000-4000-8000-000000000005','authenticated','authenticated','compliance-f1-outsider@example.test','{}'::jsonb,now(),now());

UPDATE public.fkt_account_approvals
SET status='approved', reviewed_at=clock_timestamp(), reviewed_by=user_id,
    review_note='Compliance F1 authorization test fixture'
WHERE status='pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE 'compliance-f1-%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES
 ('b9330000-0000-4000-8000-000000000001','a9330000-0000-4000-8000-000000000001','obras','Compliance F1 workspace A'),
 ('b9330000-0000-4000-8000-000000000002','a9330000-0000-4000-8000-000000000004','obras','Compliance F1 workspace B');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active)
VALUES
 ('b9330000-0000-4000-8000-000000000001','compliance',true),
 ('b9330000-0000-4000-8000-000000000002','compliance',true);

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES
 ('b9330000-0000-4000-8000-000000000001','a9330000-0000-4000-8000-000000000002','editor'),
 ('b9330000-0000-4000-8000-000000000001','a9330000-0000-4000-8000-000000000003','viewer');

INSERT INTO public.compliance_profiles (workspace_id,legal_name,created_by)
VALUES
 ('b9330000-0000-4000-8000-000000000001','Organização A','a9330000-0000-4000-8000-000000000001'),
 ('b9330000-0000-4000-8000-000000000002','Organização B','a9330000-0000-4000-8000-000000000004');

INSERT INTO public.compliance_treatments (id,workspace_id,reference,name,organisation_role,created_by)
VALUES
 ('c9330000-0000-4000-8000-000000000001','b9330000-0000-4000-8000-000000000001','A-001','Tratamento A','processor','a9330000-0000-4000-8000-000000000001'),
 ('c9330000-0000-4000-8000-000000000002','b9330000-0000-4000-8000-000000000002','B-001','Tratamento B','processor','a9330000-0000-4000-8000-000000000004');

SELECT plan(13);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9330000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a9330000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT is((SELECT count(*)::integer FROM public.compliance_treatments),1,
  'Owner A reads only workspace A treatments');
SELECT is((SELECT count(*)::integer FROM public.compliance_profiles),1,
  'Owner A reads only workspace A profile');

SELECT set_config('request.jwt.claim.sub','a9330000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a9330000-0000-4000-8000-000000000002","role":"authenticated"}',true);
SELECT is((SELECT count(*)::integer FROM public.compliance_treatments),1,
  'Editor reads treatments in its workspace');

SELECT set_config('request.jwt.claim.sub','a9330000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"a9330000-0000-4000-8000-000000000003","role":"authenticated"}',true);
SELECT is((SELECT count(*)::integer FROM public.compliance_treatments),1,
  'Viewer reads treatments in its workspace');

SELECT set_config('request.jwt.claim.sub','a9330000-0000-4000-8000-000000000004',true);
SELECT set_config('request.jwt.claims','{"sub":"a9330000-0000-4000-8000-000000000004","role":"authenticated"}',true);
SELECT is((SELECT count(*)::integer FROM public.compliance_treatments),1,
  'Owner B reads only workspace B treatments');
SELECT is((SELECT count(*)::integer FROM public.compliance_profiles),1,
  'Owner B reads only workspace B profile');

SELECT set_config('request.jwt.claim.sub','a9330000-0000-4000-8000-000000000005',true);
SELECT set_config('request.jwt.claims','{"sub":"a9330000-0000-4000-8000-000000000005","role":"authenticated"}',true);
SELECT is((SELECT count(*)::integer FROM public.compliance_treatments),0,
  'External account cannot read treatments from either workspace');

SELECT set_config('request.jwt.claim.sub','a9330000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a9330000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT lives_ok(
  $$SELECT public.compliance_save_treatment(
    'b9330000-0000-4000-8000-000000000001',NULL,'A-OWNER','Owner-created',NULL,'processor',
    ARRAY[]::text[],ARRAY[]::text[],ARRAY[]::text[],ARRAY[]::text[],false,
    ARRAY[]::text[],NULL,NULL,NULL,false,NULL,'draft','Owner F1 test'
  )$$,
  'Owner can create a treatment through the guarded RPC'
);

SELECT set_config('request.jwt.claim.sub','a9330000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a9330000-0000-4000-8000-000000000002","role":"authenticated"}',true);
SELECT lives_ok(
  $$SELECT public.compliance_save_treatment(
    'b9330000-0000-4000-8000-000000000001',NULL,'A-EDITOR','Editor-created',NULL,'processor',
    ARRAY[]::text[],ARRAY[]::text[],ARRAY[]::text[],ARRAY[]::text[],false,
    ARRAY[]::text[],NULL,NULL,NULL,false,NULL,'draft','Editor F1 test'
  )$$,
  'Editor can create a treatment through the guarded RPC'
);

SELECT set_config('request.jwt.claim.sub','a9330000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"a9330000-0000-4000-8000-000000000003","role":"authenticated"}',true);
SELECT throws_ok(
  $$SELECT public.compliance_save_treatment(
    'b9330000-0000-4000-8000-000000000001',NULL,'A-VIEWER','Viewer-denied',NULL,'processor',
    ARRAY[]::text[],ARRAY[]::text[],ARRAY[]::text[],ARRAY[]::text[],false,
    ARRAY[]::text[],NULL,NULL,NULL,false,NULL,'draft','Viewer F1 test'
  )$$,
  '42501',NULL,'Viewer cannot create a treatment through the RPC'
);

SELECT set_config('request.jwt.claim.sub','a9330000-0000-4000-8000-000000000005',true);
SELECT set_config('request.jwt.claims','{"sub":"a9330000-0000-4000-8000-000000000005","role":"authenticated"}',true);
SELECT throws_ok(
  $$SELECT public.compliance_save_treatment(
    'b9330000-0000-4000-8000-000000000001',NULL,'A-OUTSIDER','Outsider-denied',NULL,'processor',
    ARRAY[]::text[],ARRAY[]::text[],ARRAY[]::text[],ARRAY[]::text[],false,
    ARRAY[]::text[],NULL,NULL,NULL,false,NULL,'draft','Outsider F1 test'
  )$$,
  '42501',NULL,'External account cannot create a treatment in workspace A'
);

SELECT set_config('request.jwt.claim.sub','a9330000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a9330000-0000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT throws_ok(
  $$SELECT public.compliance_save_treatment(
    'b9330000-0000-4000-8000-000000000001','c9330000-0000-4000-8000-000000000002',
    'B-TAMPER','Cross-work update denied',NULL,'processor',
    ARRAY[]::text[],ARRAY[]::text[],ARRAY[]::text[],ARRAY[]::text[],false,
    ARRAY[]::text[],NULL,NULL,NULL,false,NULL,'draft','Cross-work tampering test'
  )$$,
  'P0002',NULL,'Owner A cannot update a treatment belonging to workspace B'
);

RESET ROLE;
UPDATE public.workspace_modules
SET is_active=false
WHERE workspace_id='b9330000-0000-4000-8000-000000000002'
  AND module_slug='compliance';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a9330000-0000-4000-8000-000000000004',true);
SELECT set_config('request.jwt.claims','{"sub":"a9330000-0000-4000-8000-000000000004","role":"authenticated"}',true);
SELECT throws_ok(
  $$SELECT public.compliance_save_treatment(
    'b9330000-0000-4000-8000-000000000002',NULL,'B-INACTIVE','Inactive denied',NULL,'processor',
    ARRAY[]::text[],ARRAY[]::text[],ARRAY[]::text[],ARRAY[]::text[],false,
    ARRAY[]::text[],NULL,NULL,NULL,false,NULL,'draft','Inactive module test'
  )$$,
  '42501',NULL,'Workspace owner cannot write while Compliance module is inactive'
);

SELECT * FROM finish();
ROLLBACK;

-- Regression tests for the security hardening migration.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at) VALUES
 ('a2026120-2000-4000-8000-000000000001','authenticated','authenticated','works-member@example.test','{}'::jsonb,now(),now()),
 ('a2026120-2000-4000-8000-000000000002','authenticated','authenticated','lex-member@example.test','{}'::jsonb,now(),now()),
 ('a2026120-2000-4000-8000-000000000003','authenticated','authenticated','security-outsider@example.test','{}'::jsonb,now(),now()),
 ('a2026120-2000-4000-8000-000000000004','authenticated','authenticated','security-admin@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name) VALUES
 ('b2026120-2000-4000-8000-000000000001','a2026120-2000-4000-8000-000000000001','obras','Security Works'),
 ('b2026120-2000-4000-8000-000000000002','a2026120-2000-4000-8000-000000000002','juridico','Security Lex');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active)
VALUES ('b2026120-2000-4000-8000-000000000001','obras',true),
('b2026120-2000-4000-8000-000000000002','juridico',true);

UPDATE auth.users SET email_confirmed_at = now() WHERE id = 'a2026120-2000-4000-8000-000000000004';

INSERT INTO public.fkt_global_admins (user_id,note)
VALUES ('a2026120-2000-4000-8000-000000000004','Security regression fixture');

SELECT plan(10);

SELECT ok(
  has_function_privilege('authenticated','private.obras_taxas_iva_can_read()','EXECUTE'),
  'Authenticated users can evaluate the VAT read policy helper'
);
SELECT ok(
  NOT has_function_privilege('anon','private.obras_taxas_iva_can_read()','EXECUTE'),
  'Anonymous users cannot execute the VAT read policy helper'
);
SELECT ok(
  has_function_privilege('authenticated','public.create_application_with_factos(uuid,uuid,uuid,text,text,uuid[])','EXECUTE'),
  'Authenticated users retain access to the application RPC'
);
SELECT ok(
  NOT has_function_privilege('anon','public.create_application_with_factos(uuid,uuid,uuid,text,text,uuid[])','EXECUTE'),
  'Anonymous users cannot execute the application RPC'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='obras_taxas_iva'
    AND policyname='obras_taxas_iva_read' AND cmd='SELECT'),
  'VAT SELECT policy is installed'
);
SELECT ok(
  NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='obras_taxas_iva'
    AND cmd='ALL' AND policyname <> 'fkt_account_approval_gate'),
  'VAT table has no broad ALL policy'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a2026120-2000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"a2026120-2000-4000-8000-000000000001","role":"authenticated"}',true);
SELECT ok(private.obras_taxas_iva_can_read(), 'A member of a Works workspace can read VAT rates');

SELECT set_config('request.jwt.claim.sub','a2026120-2000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"a2026120-2000-4000-8000-000000000002","role":"authenticated"}',true);
SELECT ok(NOT private.obras_taxas_iva_can_read(), 'A member of a non-Works workspace cannot read VAT rates');

SELECT set_config('request.jwt.claim.sub','a2026120-2000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"a2026120-2000-4000-8000-000000000003","role":"authenticated"}',true);
SELECT ok(NOT private.obras_taxas_iva_can_read(), 'A user outside all workspaces cannot read VAT rates');

SELECT set_config('request.jwt.claim.sub','a2026120-2000-4000-8000-000000000004',true);
SELECT set_config('request.jwt.claims','{"sub":"a2026120-2000-4000-8000-000000000004","role":"authenticated"}',true);
SELECT ok(private.obras_taxas_iva_can_read(), 'A global administrator can read VAT rates');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;

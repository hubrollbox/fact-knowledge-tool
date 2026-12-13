-- FKT Inspect: prove that NC creation rolls back if its typed source cannot be linked.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(2);

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at)
VALUES
 ('a1650000-0000-4000-8000-000000000001','authenticated','authenticated','inspect-nc-atomic-owner@example.test','{}'::jsonb,now(),now()),
 ('a1650000-0000-4000-8000-000000000002','authenticated','authenticated','inspect-nc-atomic-manager@example.test','{}'::jsonb,now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('b1650000-0000-4000-8000-000000000001','a1650000-0000-4000-8000-000000000001','inspect','Inspect NC atomic rollback');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active)
VALUES ('b1650000-0000-4000-8000-000000000001','inspect',true);

INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES ('b1650000-0000-4000-8000-000000000001','a1650000-0000-4000-8000-000000000002','editor');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1650000-0000-4000-8000-000000000001',true);
INSERT INTO public.inspect_organisations (id,workspace_id,organisation_type,display_name)
VALUES ('c1650000-0000-4000-8000-000000000001','b1650000-0000-4000-8000-000000000001','operator','Organização teste transaccional');
INSERT INTO public.inspect_establishments (id,inspect_organisation_id,display_name)
VALUES ('d1650000-0000-4000-8000-000000000001','c1650000-0000-4000-8000-000000000001','Estabelecimento teste transaccional');
INSERT INTO public.inspect_establishment_memberships (inspect_organisation_id,establishment_id,user_id,role)
VALUES ('c1650000-0000-4000-8000-000000000001','d1650000-0000-4000-8000-000000000001','a1650000-0000-4000-8000-000000000002','manager');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1650000-0000-4000-8000-000000000002',true);

SELECT throws_ok(
 $q$ SELECT public.inspect_create_nonconformity_from_source(
   'c1650000-0000-4000-8000-000000000001',
   'd1650000-0000-4000-8000-000000000001',
   'NC-ROLLBACK-01',
   'Falha deliberada na ligação da origem',
   'Teste transaccional: origem inexistente',
   'major',
   NULL,
   'monitoring_record',
   'e1650000-0000-4000-8000-000000000099',
   NULL
 ) $q$,
 '23503',
 NULL,
 'A origem inexistente provoca falha na segunda inserção'
);

SELECT is(
 (SELECT count(*)::bigint FROM public.inspect_nonconformities
  WHERE inspect_organisation_id='c1650000-0000-4000-8000-000000000001'
    AND reference_code='NC-ROLLBACK-01'),
 0::bigint,
 'A NC inicial também é revertida quando a ligação à origem falha'
);

SELECT * FROM finish();
ROLLBACK;

-- FKT Inspect — lot capability RPC contract and role behaviour.
-- Local/CI only. Fixtures are rolled back.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id,aud,role,email,created_at,updated_at)
VALUES
 ('c1000000-0000-4000-8000-000000000001','authenticated','authenticated','cap-owner@example.test',now(),now()),
 ('c1000000-0000-4000-8000-000000000002','authenticated','authenticated','cap-admin@example.test',now(),now()),
 ('c1000000-0000-4000-8000-000000000003','authenticated','authenticated','cap-manager@example.test',now(),now()),
 ('c1000000-0000-4000-8000-000000000004','authenticated','authenticated','cap-haccp@example.test',now(),now()),
 ('c1000000-0000-4000-8000-000000000005','authenticated','authenticated','cap-staff@example.test',now(),now()),
 ('c1000000-0000-4000-8000-000000000006','authenticated','authenticated','cap-viewer@example.test',now(),now()),
 ('c1000000-0000-4000-8000-000000000007','authenticated','authenticated','cap-outsider@example.test',now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces(id,user_id,modulo,name)
VALUES ('c2000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000001','inspect','Inspect capability test');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active)
VALUES ('c2000000-0000-4000-8000-000000000001','inspect',true);

INSERT INTO public.workspace_members(workspace_id,user_id,role)
VALUES
 ('c2000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000002','editor'),
 ('c2000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000003','viewer'),
 ('c2000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000004','viewer'),
 ('c2000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000005','viewer'),
 ('c2000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000006','viewer'),
 ('c2000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000007','viewer');

SELECT set_config('request.jwt.claim.sub','c1000000-0000-4000-8000-000000000001',true);
INSERT INTO public.inspect_organisations(workspace_id,organisation_type,display_name)
VALUES ('c2000000-0000-4000-8000-000000000001','operator','Capability test organisation');
INSERT INTO public.inspect_establishments(inspect_organisation_id,display_name)
SELECT id,'Capability test establishment'
FROM public.inspect_organisations
WHERE workspace_id='c2000000-0000-4000-8000-000000000001';

SELECT set_config('test.cap.org',(SELECT id::text FROM public.inspect_organisations WHERE workspace_id='c2000000-0000-4000-8000-000000000001'),true);
SELECT set_config('test.cap.est',(SELECT id::text FROM public.inspect_establishments WHERE inspect_organisation_id=current_setting('test.cap.org')::uuid),true);

SELECT plan(19);

SELECT has_function('public','inspect_get_lot_capabilities',ARRAY['uuid'],'RPC de capacidades de lote');
SELECT ok(has_function_privilege('authenticated','public.inspect_get_lot_capabilities(uuid)','EXECUTE'),'authenticated pode consultar capacidades');
SELECT ok(NOT has_function_privilege('anon','public.inspect_get_lot_capabilities(uuid)','EXECUTE'),'anon não pode consultar capacidades');
SELECT ok((SELECT p.proconfig @> ARRAY['search_path=""'] FROM pg_proc p WHERE p.oid='public.inspect_get_lot_capabilities(uuid)'::regprocedure),'RPC usa search_path vazio');

-- Core Owner appoints the first Inspect manager; manager appoints operational roles.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c1000000-0000-4000-8000-000000000001',true);
INSERT INTO public.inspect_establishment_memberships(inspect_organisation_id,establishment_id,user_id,role)
VALUES(current_setting('test.cap.org')::uuid,current_setting('test.cap.est')::uuid,'c1000000-0000-4000-8000-000000000003','manager');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c1000000-0000-4000-8000-000000000003',true);
INSERT INTO public.inspect_establishment_memberships(inspect_organisation_id,establishment_id,user_id,role)
VALUES
 (current_setting('test.cap.org')::uuid,current_setting('test.cap.est')::uuid,'c1000000-0000-4000-8000-000000000004','haccp_responsible'),
 (current_setting('test.cap.org')::uuid,current_setting('test.cap.est')::uuid,'c1000000-0000-4000-8000-000000000005','staff'),
 (current_setting('test.cap.org')::uuid,current_setting('test.cap.est')::uuid,'c1000000-0000-4000-8000-000000000006','viewer');

INSERT INTO public.inspect_food_products(inspect_organisation_id,establishment_id,product_code,name)
VALUES(current_setting('test.cap.org')::uuid,current_setting('test.cap.est')::uuid,'CAP-FOOD','Produto capacidades');
INSERT INTO public.inspect_suppliers(inspect_organisation_id,establishment_id,display_name)
VALUES(current_setting('test.cap.org')::uuid,current_setting('test.cap.est')::uuid,'Fornecedor capacidades');

SELECT set_config('test.cap.product',(SELECT id::text FROM public.inspect_food_products WHERE product_code='CAP-FOOD'),true);
SELECT set_config('test.cap.supplier',(SELECT id::text FROM public.inspect_suppliers WHERE display_name='Fornecedor capacidades'),true);
RESET ROLE;

-- Lot fixtures are inserted as the migration/test owner; actor permissions are
-- exercised below under authenticated JWT roles.
INSERT INTO public.inspect_lots(inspect_organisation_id,establishment_id,food_product_id,internal_lot_code,origin_type,supplier_id,received_on)
VALUES(current_setting('test.cap.org')::uuid,current_setting('test.cap.est')::uuid,current_setting('test.cap.product')::uuid,'CAP-SUPPLIER','supplier',current_setting('test.cap.supplier')::uuid,current_date);
INSERT INTO public.inspect_lots(inspect_organisation_id,establishment_id,food_product_id,internal_lot_code,origin_type)
VALUES(current_setting('test.cap.org')::uuid,current_setting('test.cap.est')::uuid,current_setting('test.cap.product')::uuid,'CAP-INTERNAL','internal_preparation');

SELECT set_config('test.cap.supplier_lot',(SELECT id::text FROM public.inspect_lots WHERE internal_lot_code='CAP-SUPPLIER'),true);
SELECT set_config('test.cap.internal_lot',(SELECT id::text FROM public.inspect_lots WHERE internal_lot_code='CAP-INTERNAL'),true);
RESET ROLE;

-- Manager: all permitted actions on supplier lots; return is not available on internal lots.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c1000000-0000-4000-8000-000000000003',true);
SELECT ok((public.inspect_get_lot_capabilities(current_setting('test.cap.supplier_lot')::uuid)->>'can_record_used')::boolean,'manager can record use');
SELECT ok((public.inspect_get_lot_capabilities(current_setting('test.cap.supplier_lot')::uuid)->>'can_record_returned')::boolean,'manager can return supplier lot');
SELECT ok((public.inspect_get_lot_capabilities(current_setting('test.cap.supplier_lot')::uuid)->>'can_record_discarded')::boolean,'manager can discard');
SELECT ok(NOT (public.inspect_get_lot_capabilities(current_setting('test.cap.internal_lot')::uuid)->>'can_record_returned')::boolean,'manager cannot return internal lot');
RESET ROLE;

-- HACCP responsible has the same lot-operation capabilities as manager.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c1000000-0000-4000-8000-000000000004',true);
SELECT ok((public.inspect_get_lot_capabilities(current_setting('test.cap.supplier_lot')::uuid)->>'can_record_returned')::boolean,'HACCP responsible can return supplier lot');
SELECT ok((public.inspect_get_lot_capabilities(current_setting('test.cap.supplier_lot')::uuid)->>'can_record_discarded')::boolean,'HACCP responsible can discard');
RESET ROLE;

-- Staff can use/open but cannot return/discard.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c1000000-0000-4000-8000-000000000005',true);
SELECT ok((public.inspect_get_lot_capabilities(current_setting('test.cap.supplier_lot')::uuid)->>'can_record_used')::boolean,'staff can record use');
SELECT ok((public.inspect_get_lot_capabilities(current_setting('test.cap.supplier_lot')::uuid)->>'can_open_package')::boolean,'staff can open package');
SELECT ok(NOT (public.inspect_get_lot_capabilities(current_setting('test.cap.supplier_lot')::uuid)->>'can_record_returned')::boolean,'staff cannot return');
SELECT ok(NOT (public.inspect_get_lot_capabilities(current_setting('test.cap.supplier_lot')::uuid)->>'can_record_discarded')::boolean,'staff cannot discard');
RESET ROLE;

-- Dedicated Inspect viewer has read-only traceability access.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c1000000-0000-4000-8000-000000000006',true);
SELECT ok((public.inspect_get_lot_capabilities(current_setting('test.cap.supplier_lot')::uuid)->>'can_read_traceability')::boolean,'Inspect viewer can read traceability');
SELECT ok(NOT (public.inspect_get_lot_capabilities(current_setting('test.cap.supplier_lot')::uuid)->>'can_record_used')::boolean,'Inspect viewer cannot record use');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c1000000-0000-4000-8000-000000000007',true);
SELECT throws_ok(
  format('SELECT public.inspect_get_lot_capabilities(%L::uuid)',current_setting('test.cap.supplier_lot')),
  '42501',NULL,'Core workspace viewer without Inspect membership cannot query capabilities'
);
RESET ROLE;

-- A blocked lot remains readable according to the existing read policy but exposes no write actions.
UPDATE public.inspect_lots SET status='blocked' WHERE id=current_setting('test.cap.supplier_lot')::uuid;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','c1000000-0000-4000-8000-000000000003',true);
SELECT ok(NOT (public.inspect_get_lot_capabilities(current_setting('test.cap.supplier_lot')::uuid)->>'can_record_used')::boolean,'blocked lot exposes no use action');
SELECT ok(NOT (public.inspect_get_lot_capabilities(current_setting('test.cap.supplier_lot')::uuid)->>'can_open_package')::boolean,'blocked lot exposes no package opening action');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;

-- FKT Inspect — behavioural authorization for food receiving.
-- Local/CI only. Fixtures are rolled back; never run against remote production.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;

INSERT INTO auth.users (id, aud, role, email, created_at, updated_at)
VALUES
 ('a2000000-0000-4000-8000-000000000001','authenticated','authenticated','receiving-owner@example.test',now(),now()),
 ('a2000000-0000-4000-8000-000000000002','authenticated','authenticated','receiving-manager@example.test',now(),now()),
 ('a2000000-0000-4000-8000-000000000003','authenticated','authenticated','receiving-haccp@example.test',now(),now()),
 ('a2000000-0000-4000-8000-000000000004','authenticated','authenticated','receiving-staff@example.test',now(),now());

UPDATE public.fkt_account_approvals
SET status='approved', reviewed_at=clock_timestamp(), reviewed_by=user_id,
    review_note='Aprovação da fixture de teste'
WHERE status='pending'
 AND user_id IN (SELECT id FROM auth.users WHERE email LIKE 'receiving-%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('b2000000-0000-4000-8000-000000000001',
 'a2000000-0000-4000-8000-000000000001','inspect','Inspect receiving behaviour test');
INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active)
VALUES ('b2000000-0000-4000-8000-000000000001','inspect',true);
INSERT INTO public.workspace_members (workspace_id,user_id,role)
VALUES
 ('b2000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000002','editor'),
 ('b2000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000003','editor'),
 ('b2000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000004','viewer');

SELECT set_config('request.jwt.claim.sub','a2000000-0000-4000-8000-000000000001',true);
INSERT INTO public.inspect_organisations (workspace_id,organisation_type,display_name)
VALUES ('b2000000-0000-4000-8000-000000000001','operator','Organização recepção teste');
INSERT INTO public.inspect_establishments (inspect_organisation_id,display_name)
SELECT id,'Estabelecimento recepção teste'
FROM public.inspect_organisations
WHERE workspace_id='b2000000-0000-4000-8000-000000000001';

-- Core Owner appoints the first manager; the manager then appoints operational roles.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a2000000-0000-4000-8000-000000000001',true);
INSERT INTO public.inspect_establishment_memberships
 (inspect_organisation_id,establishment_id,user_id,role)
SELECT io.id,e.id,'a2000000-0000-4000-8000-000000000002','manager'
FROM public.inspect_organisations io
JOIN public.inspect_establishments e ON e.inspect_organisation_id=io.id
WHERE io.workspace_id='b2000000-0000-4000-8000-000000000001';
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a2000000-0000-4000-8000-000000000002',true);
INSERT INTO public.inspect_establishment_memberships
 (inspect_organisation_id,establishment_id,user_id,role)
SELECT io.id,e.id,'a2000000-0000-4000-8000-000000000003','haccp_responsible'
FROM public.inspect_organisations io
JOIN public.inspect_establishments e ON e.inspect_organisation_id=io.id
WHERE io.workspace_id='b2000000-0000-4000-8000-000000000001';
INSERT INTO public.inspect_establishment_memberships
 (inspect_organisation_id,establishment_id,user_id,role)
SELECT io.id,e.id,'a2000000-0000-4000-8000-000000000004','staff'
FROM public.inspect_organisations io
JOIN public.inspect_establishments e ON e.inspect_organisation_id=io.id
WHERE io.workspace_id='b2000000-0000-4000-8000-000000000001';
RESET ROLE;

SELECT plan(13);

-- Manager owns the supplier and food-product catalogue.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a2000000-0000-4000-8000-000000000002',true);
SELECT lives_ok(
 $q$ INSERT INTO public.inspect_suppliers(inspect_organisation_id,establishment_id,display_name)
     SELECT io.id,e.id,'Fornecedor teste'
     FROM public.inspect_organisations io JOIN public.inspect_establishments e
       ON e.inspect_organisation_id=io.id
     WHERE io.workspace_id='b2000000-0000-4000-8000-000000000001' $q$,
 'Manager can create a supplier'
);
SELECT lives_ok(
 $q$ INSERT INTO public.inspect_food_products(inspect_organisation_id,establishment_id,name)
     SELECT io.id,e.id,'Produto teste'
     FROM public.inspect_organisations io JOIN public.inspect_establishments e
       ON e.inspect_organisation_id=io.id
     WHERE io.workspace_id='b2000000-0000-4000-8000-000000000001' $q$,
 'Manager can create a food product'
);
RESET ROLE;

-- HACCP responsible can use the catalogue, but cannot manage it.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a2000000-0000-4000-8000-000000000003',true);
SELECT throws_ok(
 $q$ INSERT INTO public.inspect_suppliers(inspect_organisation_id,establishment_id,display_name)
     SELECT io.id,e.id,'Fornecedor indevido'
     FROM public.inspect_organisations io JOIN public.inspect_establishments e
       ON e.inspect_organisation_id=io.id
     WHERE io.workspace_id='b2000000-0000-4000-8000-000000000001' $q$,
 '42501',NULL,'HACCP responsible cannot create suppliers'
);
SELECT throws_ok(
 $q$ INSERT INTO public.inspect_food_products(inspect_organisation_id,establishment_id,name)
     SELECT io.id,e.id,'Produto indevido'
     FROM public.inspect_organisations io JOIN public.inspect_establishments e
       ON e.inspect_organisation_id=io.id
     WHERE io.workspace_id='b2000000-0000-4000-8000-000000000001' $q$,
 '42501',NULL,'HACCP responsible cannot create food products'
);
SELECT lives_ok(
 $q$ INSERT INTO public.inspect_receipts
      (inspect_organisation_id,establishment_id,supplier_id,received_at,delivery_reference)
     SELECT io.id,e.id,s.id,clock_timestamp(),'GUIA-TESTE'
     FROM public.inspect_organisations io
     JOIN public.inspect_establishments e ON e.inspect_organisation_id=io.id
     JOIN public.inspect_suppliers s ON s.establishment_id=e.id
     WHERE io.workspace_id='b2000000-0000-4000-8000-000000000001' $q$,
 'HACCP responsible can create a pending receipt'
);
SELECT lives_ok(
 $q$ INSERT INTO public.inspect_receipt_items
      (inspect_organisation_id,establishment_id,receipt_id,food_product_id,quantity,unit_code,condition_status)
     SELECT r.inspect_organisation_id,r.establishment_id,r.id,p.id,1,'kg','accepted'
     FROM public.inspect_receipts r
     JOIN public.inspect_food_products p ON p.establishment_id=r.establishment_id
     WHERE r.delivery_reference='GUIA-TESTE' $q$,
 'HACCP responsible can add and classify a pending receipt item'
);
RESET ROLE;

-- Staff can read the receiving records but cannot create or change them.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a2000000-0000-4000-8000-000000000004',true);
SELECT is((SELECT count(*)::integer FROM public.inspect_suppliers),1,
 'Staff can read suppliers in the assigned establishment');
SELECT is((SELECT count(*)::integer FROM public.inspect_receipts),1,
 'Staff can read receipts in the assigned establishment');
SELECT throws_ok(
 $q$ INSERT INTO public.inspect_receipts
      (inspect_organisation_id,establishment_id,supplier_id,received_at)
     SELECT io.id,e.id,s.id,clock_timestamp()
     FROM public.inspect_organisations io
     JOIN public.inspect_establishments e ON e.inspect_organisation_id=io.id
     JOIN public.inspect_suppliers s ON s.establishment_id=e.id
     WHERE io.workspace_id='b2000000-0000-4000-8000-000000000001' $q$,
 '42501',NULL,'Staff cannot create receipts'
);
SELECT throws_ok(
 $q$ INSERT INTO public.inspect_receipt_items
      (inspect_organisation_id,establishment_id,receipt_id,food_product_id,quantity,unit_code)
     SELECT r.inspect_organisation_id,r.establishment_id,r.id,p.id,2,'kg'
     FROM public.inspect_receipts r
     JOIN public.inspect_food_products p ON p.establishment_id=r.establishment_id
     WHERE r.delivery_reference='GUIA-TESTE' $q$,
 '42501',NULL,'Staff cannot add receipt items'
);
RESET ROLE;

-- Finalisation is available to HACCP responsible and makes the receipt immutable.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a2000000-0000-4000-8000-000000000003',true);
SELECT lives_ok(
 $q$ SELECT public.inspect_finalize_receipt(id)
     FROM public.inspect_receipts WHERE delivery_reference='GUIA-TESTE' $q$,
 'HACCP responsible can finalise a fully classified receipt'
);
SELECT throws_ok(
 $q$ INSERT INTO public.inspect_receipt_items
      (inspect_organisation_id,establishment_id,receipt_id,food_product_id,quantity,unit_code,condition_status)
     SELECT r.inspect_organisation_id,r.establishment_id,r.id,p.id,1,'kg','accepted'
     FROM public.inspect_receipts r
     JOIN public.inspect_food_products p ON p.establishment_id=r.establishment_id
     WHERE r.delivery_reference='GUIA-TESTE' $q$,
 '23514',NULL,'A finalised receipt rejects additional items'
);
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;

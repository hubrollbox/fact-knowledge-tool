-- FKT Inspect — behavioural tests for transactional lot transformation.
-- Local/CI only. All fixtures are rolled back.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions,public;
BEGIN;

INSERT INTO auth.users(id,aud,role,email,created_at,updated_at) VALUES
 ('a1780000-0000-4000-8000-000000000001','authenticated','authenticated','inspect-lot-owner@example.test',now(),now()),
 ('a1780000-0000-4000-8000-000000000002','authenticated','authenticated','inspect-lot-outsider@example.test',now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');
INSERT INTO public.workspaces(id,user_id,modulo,name) VALUES
 ('b1780000-0000-4000-8000-000000000001','a1780000-0000-4000-8000-000000000001','inspect','Inspect lot transformation tests');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active)
VALUES ('b1780000-0000-4000-8000-000000000001','inspect',true);
INSERT INTO public.workspace_members(workspace_id,user_id,role)
 VALUES('b1780000-0000-4000-8000-000000000001','a1780000-0000-4000-8000-000000000002','viewer');
SELECT set_config('request.jwt.claim.sub','a1780000-0000-4000-8000-000000000001',true);
INSERT INTO public.inspect_organisations(workspace_id,organisation_type,display_name)
 VALUES('b1780000-0000-4000-8000-000000000001','operator','Organização de rastreabilidade');
INSERT INTO public.inspect_establishments(inspect_organisation_id,display_name)
 SELECT id,'Estabelecimento A' FROM public.inspect_organisations
 WHERE workspace_id='b1780000-0000-4000-8000-000000000001';
INSERT INTO public.inspect_establishments(inspect_organisation_id,display_name)
 SELECT id,'Estabelecimento B' FROM public.inspect_organisations
 WHERE workspace_id='b1780000-0000-4000-8000-000000000001';
INSERT INTO public.inspect_establishment_memberships(inspect_organisation_id,establishment_id,user_id,role)
 SELECT io.id,e.id,'a1780000-0000-4000-8000-000000000001','manager'
 FROM public.inspect_organisations io JOIN public.inspect_establishments e
  ON e.inspect_organisation_id=io.id
 WHERE io.workspace_id='b1780000-0000-4000-8000-000000000001';
INSERT INTO public.inspect_food_products(inspect_organisation_id,establishment_id,name)
 SELECT io.id,e.id,'Produto A'
 FROM public.inspect_organisations io JOIN public.inspect_establishments e
  ON e.inspect_organisation_id=io.id
 WHERE io.workspace_id='b1780000-0000-4000-8000-000000000001';
INSERT INTO public.inspect_lots(
 id,inspect_organisation_id,establishment_id,food_product_id,internal_lot_code,origin_type,prepared_at,quantity,unit_code,status
)
SELECT x.lot_id,io.id,e.id,fp.id,x.code,'internal_preparation',now(),10,'kg',x.status
FROM (VALUES
 ('d1780000-0000-4000-8000-000000000001'::uuid,'INPUT-A1','active','Estabelecimento A'),
 ('d1780000-0000-4000-8000-000000000002'::uuid,'INPUT-A2','active','Estabelecimento A'),
 ('d1780000-0000-4000-8000-000000000003'::uuid,'INPUT-A3','blocked','Estabelecimento A'),
 ('d1780000-0000-4000-8000-000000000004'::uuid,'INPUT-B1','active','Estabelecimento B')
) AS x(lot_id,code,status,establishment_name)
JOIN public.inspect_organisations io ON io.workspace_id='b1780000-0000-4000-8000-000000000001'
JOIN public.inspect_establishments e ON e.inspect_organisation_id=io.id AND e.display_name=x.establishment_name
JOIN public.inspect_food_products fp ON fp.inspect_organisation_id=io.id AND fp.establishment_id=e.id;

SELECT plan(11);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1780000-0000-4000-8000-000000000001',true);

SELECT lives_ok(
 $q$ SELECT public.inspect_record_lot_transformation(
  'OUTPUT-001',
  (SELECT id FROM public.inspect_food_products WHERE name='Produto A' AND establishment_id=(
   SELECT id FROM public.inspect_establishments WHERE display_name='Estabelecimento A')),
  now(),'Preparação de teste',
  '[{"lot_id":"d1780000-0000-4000-8000-000000000001","quantity":2,"unit_code":"kg"},
    {"lot_id":"d1780000-0000-4000-8000-000000000002","quantity":3,"unit_code":"kg"}]'::jsonb
 ) $q$,
 'Manager regista uma transformação com dois lotes de entrada activos'
);
SELECT is(
 (SELECT origin_type FROM public.inspect_lots WHERE internal_lot_code='OUTPUT-001'),
 'transformation',
 'É criado um lote interno de saída'
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_lot_transformation_inputs ti
  JOIN public.inspect_lot_transformations t ON t.id=ti.transformation_id
  JOIN public.inspect_lots l ON l.id=t.output_lot_id
  WHERE l.internal_lot_code='OUTPUT-001'),
 2,
 'A linhagem preserva ambos os lotes de entrada'
);
SELECT is(
 (SELECT count(*)::integer FROM public.inspect_lot_events ev
  JOIN public.inspect_lots l ON l.id=ev.lot_id
  WHERE l.internal_lot_code='OUTPUT-001'),
 4,
 'A criação, transformação e ligações geram quatro eventos de rastreabilidade'
);

SELECT throws_ok(
 $q$ SELECT public.inspect_record_lot_transformation(
  'OUTPUT-BLOCKED',
  (SELECT id FROM public.inspect_food_products WHERE name='Produto A' AND establishment_id=(
   SELECT id FROM public.inspect_establishments WHERE display_name='Estabelecimento A')),
  now(),'Não deve aceitar lote bloqueado',
  '[{"lot_id":"d1780000-0000-4000-8000-000000000003","quantity":1,"unit_code":"kg"}]'::jsonb
 ) $q$,
 '23514',NULL,
 'Não permite transformar um lote bloqueado'
);
SELECT is((SELECT count(*)::integer FROM public.inspect_lots WHERE internal_lot_code='OUTPUT-BLOCKED'),0,
 'A falha não deixa um lote de saída parcial');

SELECT throws_ok(
 $q$ SELECT public.inspect_record_lot_transformation(
  'OUTPUT-CROSS',
  (SELECT id FROM public.inspect_food_products WHERE name='Produto A' AND establishment_id=(
   SELECT id FROM public.inspect_establishments WHERE display_name='Estabelecimento A')),
  now(),'Não deve aceitar lote de outro estabelecimento',
  '[{"lot_id":"d1780000-0000-4000-8000-000000000001","quantity":1,"unit_code":"kg"},
    {"lot_id":"d1780000-0000-4000-8000-000000000004","quantity":1,"unit_code":"kg"}]'::jsonb
 ) $q$,
 '23514',NULL,
 'Não permite misturar lotes de estabelecimentos diferentes'
);
SELECT is((SELECT count(*)::integer FROM public.inspect_lots WHERE internal_lot_code='OUTPUT-CROSS'),0,
 'A falha de isolamento não deixa um lote de saída parcial');

SELECT ok(
 position('FOR UPDATE OF l' IN pg_get_functiondef(
  'public.inspect_record_lot_transformation(text,uuid,timestamptz,text,jsonb,date,numeric,text,text,text)'::regprocedure
 ))>0,
 'A RPC bloqueia os lotes de entrada antes de validar e criar a transformação'
);

SELECT throws_ok(
 $q$ SELECT public.inspect_record_lot_transformation(
  'OUTPUT-DUPLICATE',
  (SELECT id FROM public.inspect_food_products WHERE name='Produto A' AND establishment_id=(
   SELECT id FROM public.inspect_establishments WHERE display_name='Estabelecimento A')),
  now(),'Não deve aceitar lote repetido',
  '[{"lot_id":"d1780000-0000-4000-8000-000000000001","quantity":1,"unit_code":"kg"},
    {"lot_id":"d1780000-0000-4000-8000-000000000001","quantity":1,"unit_code":"kg"}]'::jsonb
 ) $q$,
 '23514',NULL,
 'Não permite repetir o mesmo lote de entrada'
);

SELECT set_config('request.jwt.claim.sub','a1780000-0000-4000-8000-000000000002',true);
SELECT throws_ok(
 $q$ SELECT public.inspect_record_lot_transformation(
  'OUTPUT-OUTSIDER',
  (SELECT id FROM public.inspect_food_products WHERE name='Produto A' AND establishment_id=(
   SELECT id FROM public.inspect_establishments WHERE display_name='Estabelecimento A')),
  now(),'Não deve permitir utilizador sem papel Inspect',
  '[{"lot_id":"d1780000-0000-4000-8000-000000000001","quantity":1,"unit_code":"kg"}]'::jsonb
 ) $q$,
 '42501',NULL,
 'Utilizador sem papel Inspect activo não pode criar transformações'
);
RESET ROLE;

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;

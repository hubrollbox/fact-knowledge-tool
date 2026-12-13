-- FKT Inspect — traceability search RPC and tenant-scope checks.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions,public;
BEGIN;

INSERT INTO auth.users(id,aud,role,email,created_at,updated_at) VALUES
 ('a1790000-0000-4000-8000-000000000001','authenticated','authenticated','inspect-trace-owner@example.test',now(),now()),
 ('a1790000-0000-4000-8000-000000000002','authenticated','authenticated','inspect-trace-outsider@example.test',now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');
INSERT INTO public.workspaces(id,user_id,modulo,name) VALUES
 ('b1790000-0000-4000-8000-000000000001','a1790000-0000-4000-8000-000000000001','inspect','Inspect traceability tests');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active)
VALUES ('b1790000-0000-4000-8000-000000000001','inspect',true);
INSERT INTO public.workspace_members(workspace_id,user_id,role)
 VALUES('b1790000-0000-4000-8000-000000000001','a1790000-0000-4000-8000-000000000002','viewer');
SELECT set_config('request.jwt.claim.sub','a1790000-0000-4000-8000-000000000001',true);
INSERT INTO public.inspect_organisations(workspace_id,organisation_type,display_name)
 VALUES('b1790000-0000-4000-8000-000000000001','operator','Organização de rastreabilidade');
INSERT INTO public.inspect_establishments(inspect_organisation_id,display_name)
 SELECT id,'Estabelecimento A' FROM public.inspect_organisations
 WHERE workspace_id='b1790000-0000-4000-8000-000000000001';
INSERT INTO public.inspect_establishment_memberships(inspect_organisation_id,establishment_id,user_id,role)
 SELECT io.id,e.id,'a1790000-0000-4000-8000-000000000001','manager'
 FROM public.inspect_organisations io JOIN public.inspect_establishments e
  ON e.inspect_organisation_id=io.id
 WHERE io.workspace_id='b1790000-0000-4000-8000-000000000001';
INSERT INTO public.inspect_food_products(inspect_organisation_id,establishment_id,name)
 SELECT io.id,e.id,'Produto A'
 FROM public.inspect_organisations io JOIN public.inspect_establishments e
  ON e.inspect_organisation_id=io.id
 WHERE io.workspace_id='b1790000-0000-4000-8000-000000000001';
INSERT INTO public.inspect_lots(
 id,inspect_organisation_id,establishment_id,food_product_id,internal_lot_code,origin_type,prepared_at,quantity,unit_code,status
)
SELECT x.lot_id,io.id,e.id,fp.id,x.code,'internal_preparation',now(),10,'kg','active'
FROM (VALUES
 ('d1790000-0000-4000-8000-000000000001'::uuid,'TRACE-INPUT-1'),
 ('d1790000-0000-4000-8000-000000000002'::uuid,'TRACE-INPUT-2')
) AS x(lot_id,code)
JOIN public.inspect_organisations io ON io.workspace_id='b1790000-0000-4000-8000-000000000001'
JOIN public.inspect_establishments e ON e.inspect_organisation_id=io.id
JOIN public.inspect_food_products fp ON fp.inspect_organisation_id=io.id AND fp.establishment_id=e.id;
SELECT public.inspect_record_lot_transformation(
 'TRACE-OUTPUT',
 (SELECT id FROM public.inspect_food_products WHERE name='Produto A' AND establishment_id=(
  SELECT id FROM public.inspect_establishments WHERE display_name='Estabelecimento A')),
 now(),'Transformação para teste',
 '[{"lot_id":"d1790000-0000-4000-8000-000000000001","quantity":2,"unit_code":"kg"},
   {"lot_id":"d1790000-0000-4000-8000-000000000002","quantity":3,"unit_code":"kg"}]'::jsonb
);

SELECT plan(9);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a1790000-0000-4000-8000-000000000001',true);

SELECT is(
 public.inspect_get_lot_traceability((SELECT id FROM public.inspect_lots WHERE internal_lot_code='TRACE-OUTPUT'))->'root_lot'->>'internal_lot_code',
 'TRACE-OUTPUT',
 'Consulta devolve o lote pesquisado como raiz'
);
SELECT is(
 (SELECT count(*)::integer FROM jsonb_array_elements(
  public.inspect_get_lot_traceability((SELECT id FROM public.inspect_lots WHERE internal_lot_code='TRACE-OUTPUT'))->'related_lots')),
 2,
 'Pesquisa do lote de saída inclui os dois lotes de origem'
);
SELECT is(
 public.inspect_get_lot_traceability((SELECT id FROM public.inspect_lots WHERE internal_lot_code='TRACE-OUTPUT'))->>'related_lot_count',
 '2',
 'Número de lotes relacionados é explícito'
);
SELECT is(
 (SELECT count(*)::integer FROM jsonb_array_elements(
  public.inspect_get_lot_traceability((SELECT id FROM public.inspect_lots WHERE internal_lot_code='TRACE-OUTPUT'))->'transformations')),
 1,
 'Pesquisa inclui transformação e respectiva linhagem'
);
SELECT is(
 (SELECT sum(jsonb_array_length(value->'event'))::integer
  FROM jsonb_array_elements(
   public.inspect_get_lot_traceability((SELECT id FROM public.inspect_lots WHERE internal_lot_code='TRACE-OUTPUT'))->'events'
  ) AS value),
 6,
 'Pesquisa inclui os seis eventos dos três lotes'
);
SELECT is(
 public.inspect_get_lot_traceability('d1790000-0000-4000-8000-000000000001'::uuid)->'root_lot'->>'internal_lot_code',
 'TRACE-INPUT-1',
 'Pesquisa inversa a partir de lote de origem encontra o lote derivado'
);
SELECT throws_ok(
 $q$ SELECT public.inspect_get_lot_traceability('ffffffff-ffff-4fff-8fff-ffffffffffff'::uuid) $q$,
 'P0002',NULL,'Lote inexistente não é revelado como resultado vazio'
);
SELECT ok(
 has_function_privilege('authenticated','public.inspect_get_lot_traceability(uuid)','EXECUTE')
 AND NOT has_function_privilege('anon','public.inspect_get_lot_traceability(uuid)','EXECUTE'),
 'RPC disponível apenas a utilizadores autenticados'
);

SELECT set_config('request.jwt.claim.sub','a1790000-0000-4000-8000-000000000002',true);
SELECT throws_ok(
 $q$ SELECT public.inspect_get_lot_traceability('d1790000-0000-4000-8000-000000000001'::uuid) $q$,
 '42501',NULL,'Membro do workspace sem membership Inspect não consulta a rastreabilidade'
);

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;

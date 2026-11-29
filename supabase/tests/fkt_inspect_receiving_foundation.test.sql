-- FKT Inspect — receiving foundation schema and access checks.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions,public;
BEGIN;
SELECT plan(23);
SELECT has_table('public','inspect_suppliers','Fornecedores');
SELECT has_table('public','inspect_food_products','Produtos alimentares');
SELECT has_table('public','inspect_receipts','Recepções');
SELECT has_table('public','inspect_receipt_items','Linhas de recepção');
SELECT ok((SELECT bool_and(relrowsecurity) FROM pg_class WHERE oid IN (
 'public.inspect_suppliers'::regclass,'public.inspect_food_products'::regclass,
 'public.inspect_receipts'::regclass,'public.inspect_receipt_items'::regclass)),'RLS activa nas quatro tabelas');
SELECT ok(NOT has_table_privilege('anon','public.inspect_suppliers','SELECT')
 AND NOT has_table_privilege('anon','public.inspect_food_products','SELECT')
 AND NOT has_table_privilege('anon','public.inspect_receipts','SELECT')
 AND NOT has_table_privilege('anon','public.inspect_receipt_items','SELECT'),'anon não lê dados');
SELECT ok(NOT has_table_privilege('authenticated','public.inspect_suppliers','DELETE')
 AND NOT has_table_privilege('authenticated','public.inspect_food_products','DELETE')
 AND NOT has_table_privilege('authenticated','public.inspect_receipts','DELETE')
 AND NOT has_table_privilege('authenticated','public.inspect_receipt_items','DELETE'),'Sem DELETE directo');
SELECT ok((SELECT count(*)=4 FROM pg_policies WHERE schemaname='public'
 AND tablename IN ('inspect_suppliers','inspect_food_products','inspect_receipts','inspect_receipt_items') AND cmd='SELECT'),'Policies SELECT presentes');
SELECT ok((SELECT count(*)=4 FROM pg_policies WHERE schemaname='public'
 AND tablename IN ('inspect_suppliers','inspect_food_products','inspect_receipts','inspect_receipt_items') AND cmd='INSERT'),'Policies INSERT presentes');
SELECT ok((SELECT count(*)=4 FROM pg_policies WHERE schemaname='public'
 AND tablename IN ('inspect_suppliers','inspect_food_products','inspect_receipts','inspect_receipt_items') AND cmd='UPDATE'),'Policies UPDATE presentes');
SELECT ok((SELECT count(*)=0 FROM pg_policies WHERE schemaname='public'
 AND tablename IN ('inspect_suppliers','inspect_food_products','inspect_receipts','inspect_receipt_items') AND cmd='DELETE'),'Sem policies DELETE');
SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_suppliers'::regclass AND contype='f')
 AND EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_food_products'::regclass AND contype='f')
 AND EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_receipts'::regclass AND contype='f'),'FKs de organização/estabelecimento');
SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_receipt_items'::regclass AND contype='u'
 AND pg_get_constraintdef(oid) LIKE '%id, inspect_organisation_id, establishment_id%'),
 'Linhas de recepção expõem chave composta para relações multi-tenant');
SELECT ok(EXISTS(
 SELECT 1 FROM pg_constraint c
 WHERE c.conrelid='public.inspect_receipts'::regclass
   AND c.confrelid='public.inspect_suppliers'::regclass AND c.contype='f'
   AND c.conkey = ARRAY[
     (SELECT attnum FROM pg_attribute WHERE attrelid=c.conrelid AND attname='supplier_id'),
     (SELECT attnum FROM pg_attribute WHERE attrelid=c.conrelid AND attname='inspect_organisation_id'),
     (SELECT attnum FROM pg_attribute WHERE attrelid=c.conrelid AND attname='establishment_id')
   ]::smallint[]
   AND c.confkey = ARRAY[
     (SELECT attnum FROM pg_attribute WHERE attrelid=c.confrelid AND attname='id'),
     (SELECT attnum FROM pg_attribute WHERE attrelid=c.confrelid AND attname='inspect_organisation_id'),
     (SELECT attnum FROM pg_attribute WHERE attrelid=c.confrelid AND attname='establishment_id')
   ]::smallint[]
),'FK fornecedor valida exactamente ID, organização e estabelecimento, pela ordem correcta');

SELECT ok(
 EXISTS(SELECT 1 FROM pg_constraint c
  WHERE c.conrelid='public.inspect_receipt_items'::regclass
   AND c.confrelid='public.inspect_receipts'::regclass AND c.contype='f'
   AND c.conkey=ARRAY[
    (SELECT attnum FROM pg_attribute WHERE attrelid=c.conrelid AND attname='receipt_id'),
    (SELECT attnum FROM pg_attribute WHERE attrelid=c.conrelid AND attname='inspect_organisation_id'),
    (SELECT attnum FROM pg_attribute WHERE attrelid=c.conrelid AND attname='establishment_id')
   ]::smallint[]
   AND c.confkey=ARRAY[
    (SELECT attnum FROM pg_attribute WHERE attrelid=c.confrelid AND attname='id'),
    (SELECT attnum FROM pg_attribute WHERE attrelid=c.confrelid AND attname='inspect_organisation_id'),
    (SELECT attnum FROM pg_attribute WHERE attrelid=c.confrelid AND attname='establishment_id')
   ]::smallint[])
 AND EXISTS(SELECT 1 FROM pg_constraint c
  WHERE c.conrelid='public.inspect_receipt_items'::regclass
   AND c.confrelid='public.inspect_food_products'::regclass AND c.contype='f'
   AND c.conkey=ARRAY[
    (SELECT attnum FROM pg_attribute WHERE attrelid=c.conrelid AND attname='food_product_id'),
    (SELECT attnum FROM pg_attribute WHERE attrelid=c.conrelid AND attname='inspect_organisation_id'),
    (SELECT attnum FROM pg_attribute WHERE attrelid=c.conrelid AND attname='establishment_id')
   ]::smallint[]
   AND c.confkey=ARRAY[
    (SELECT attnum FROM pg_attribute WHERE attrelid=c.confrelid AND attname='id'),
    (SELECT attnum FROM pg_attribute WHERE attrelid=c.confrelid AND attname='inspect_organisation_id'),
    (SELECT attnum FROM pg_attribute WHERE attrelid=c.confrelid AND attname='establishment_id')
   ]::smallint[]),
 'FKs das linhas apontam para as colunas exactas da recepção/produto e do mesmo estabelecimento');

SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_receipt_items'::regclass AND pg_get_constraintdef(oid) LIKE '%quantity%unit_code%'),'Quantidade e unidade são um par');
SELECT ok(EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_receipt_items'::regclass AND pg_get_constraintdef(oid) LIKE '%temperature_value%temperature_unit%'),'Temperatura e unidade são um par');
SELECT ok(EXISTS(SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='inspect_suppliers_reference_unique')
 AND EXISTS(SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='inspect_food_products_code_unique'),'Referências únicas por estabelecimento');
SELECT ok((SELECT count(*)=4 FROM pg_trigger WHERE NOT tgisinternal AND tgname IN (
 'inspect_suppliers_actor_fields','inspect_food_products_actor_fields','inspect_receipts_actor_fields','inspect_receipt_items_actor_fields')),'Autoria derivada no servidor');
SELECT ok((SELECT count(*)=4 FROM pg_policy
 WHERE polrelid IN ('public.inspect_suppliers'::regclass,'public.inspect_food_products'::regclass,
  'public.inspect_receipts'::regclass,'public.inspect_receipt_items'::regclass)
 AND polcmd='r' AND pg_get_expr(polqual,polrelid) LIKE '%inspect_has_active_establishment_role%'),
 'SELECT exige função Inspect activa');
SELECT ok((SELECT count(*)=2 FROM pg_policies WHERE schemaname='public'
 AND tablename IN ('inspect_suppliers','inspect_food_products') AND cmd='INSERT'
 AND with_check LIKE '%manager%'),'Só manager cria fornecedores e produtos');
SELECT ok(NOT has_column_privilege('authenticated','public.inspect_receipts','received_by','INSERT')
 AND NOT has_column_privilege('authenticated','public.inspect_receipts','recorded_at','INSERT'),
 'Autor e instante de registo não podem ser forjados pelo cliente');
SELECT ok(NOT has_column_privilege('authenticated','public.inspect_receipts','overall_status','UPDATE'),
 'Estado agregado não pode ser alterado directamente antes da RPC transaccional');
SELECT * FROM finish();
ROLLBACK;

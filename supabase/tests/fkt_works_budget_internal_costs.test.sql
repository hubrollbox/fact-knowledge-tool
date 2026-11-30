-- FKT Works internal budget costs: authorised write and version-preservation contract.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(11);

SELECT has_function('private','works_can_manage_internal_costs',ARRAY['uuid','uuid'],
  'Internal cost management permission helper exists');
SELECT ok((SELECT prosecdef FROM pg_proc WHERE oid =
  'private.works_can_manage_internal_costs(uuid,uuid)'::regprocedure),
  'Permission helper executes in a controlled SECURITY DEFINER boundary');
SELECT ok(NOT has_function_privilege('anon','private.works_can_manage_internal_costs(uuid,uuid)','EXECUTE'),
  'Anonymous users cannot invoke internal cost permission helper');
SELECT has_function('private','works_insert_budget_line_costs',ARRAY['uuid','uuid','uuid','jsonb'],
  'Internal cost writer exists');
SELECT ok((SELECT prosecdef FROM pg_proc WHERE oid =
  'private.works_insert_budget_line_costs(uuid,uuid,uuid,jsonb)'::regprocedure),
  'Internal cost writer uses SECURITY DEFINER');
SELECT ok(NOT has_function_privilege('authenticated','private.works_insert_budget_line_costs(uuid,uuid,uuid,jsonb)','EXECUTE')
  AND NOT has_function_privilege('anon','private.works_insert_budget_line_costs(uuid,uuid,uuid,jsonb)','EXECUTE'),
  'Clients cannot call the internal cost writer directly');
SELECT ok(NOT has_table_privilege('authenticated','public.obras_orcamento_custos','INSERT')
  AND NOT has_table_privilege('authenticated','public.obras_orcamento_custos','UPDATE')
  AND NOT has_table_privilege('authenticated','public.obras_orcamento_custos','DELETE'),
  'Clients have no direct write privileges on internal costs');
SELECT ok(position('works_insert_budget_line_costs' IN pg_get_functiondef(
  'private.works_create_budget(uuid,uuid,text,text,text,text,uuid,jsonb)'::regprocedure)) > 0,
  'Budget creation writes internal costs within the same transaction');
SELECT ok(position('works_insert_budget_line_costs' IN pg_get_functiondef(
  'private.works_save_budget_version(uuid,uuid,uuid,text,text,text,uuid,jsonb)'::regprocedure)) > 0,
  'Budget editing/versioning writes internal costs within the same transaction');
SELECT ok(position('works_can_manage_internal_costs' IN pg_get_functiondef(
  'private.works_save_budget_version(uuid,uuid,uuid,text,text,text,uuid,jsonb)'::regprocedure)) > 0
  AND position('custos' IN pg_get_functiondef(
  'private.works_save_budget_version(uuid,uuid,uuid,text,text,text,uuid,jsonb)'::regprocedure)) > 0,
  'Version edits require the designated contractor when costs exist and snapshot costs in audit data');

SELECT ok(
  NOT private.works_budget_change_is_material(
    '{"titulo":"Orçamento","base_tributavel":100,"total_iva":23,"total_com_iva":123,"linhas":[{"descricao":"Pintura","quantidade":1,"preco_unitario":100,"custos":[{"categoria":"materiais","descricao":"Tinta","custo_total":20}]}]}'::jsonb,
    '{"titulo":"Orçamento","base_tributavel":100,"total_iva":23,"total_com_iva":123,"linhas":[{"descricao":"Pintura","quantidade":1,"preco_unitario":100,"custos":[{"categoria":"materiais","descricao":"Tinta premium","custo_total":25}]}]}'::jsonb
  ),
  'Changes to private internal costs alone do not trigger commercial re-approval'
);

SELECT * FROM finish();
ROLLBACK;

-- FKT Works budget editing/versioning RPC contract, including immutable version header snapshots.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(20);

SELECT has_column('public', 'obras_orcamento_versoes', 'titulo', 'Each budget version stores its own commercial title');
SELECT has_column('public', 'obras_orcamento_versoes', 'entidade_proponente', 'Each budget version stores its own proponent');
SELECT has_column('public', 'obras_orcamento_versoes', 'aprovacao_herdada_de_versao_id', 'Non-material versions explicitly reference the approval they inherit');
SELECT ok((SELECT attnotnull FROM pg_attribute WHERE attrelid = 'public.obras_orcamento_versoes'::regclass AND attname = 'titulo' AND NOT attisdropped), 'Every budget version requires a title snapshot');
SELECT ok(EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'obras_orcamento_versoes_snapshot_header' AND NOT tgisinternal), 'Initial budget creation snapshots header fields into its first version');

SELECT has_function('public', 'works_save_budget_version',
  ARRAY['uuid','uuid','uuid','text','text','text','uuid','jsonb'],
  'Public budget save/version RPC exists');
SELECT has_function('private', 'works_budget_change_is_material', ARRAY['jsonb','jsonb'], 'Server-side materiality classifier exists');

SELECT has_function('private', 'works_save_budget_version',
  ARRAY['uuid','uuid','uuid','text','text','text','uuid','jsonb'],
  'Private budget save/version implementation exists');

SELECT ok((SELECT prosecdef FROM pg_proc WHERE oid =
  'private.works_save_budget_version(uuid,uuid,uuid,text,text,text,uuid,jsonb)'::regprocedure),
  'Private implementation uses SECURITY DEFINER with explicit actor and workspace checks');
SELECT ok(NOT (SELECT prosecdef FROM pg_proc WHERE oid =
  'public.works_save_budget_version(uuid,uuid,uuid,text,text,text,uuid,jsonb)'::regprocedure),
  'Public wrapper uses SECURITY INVOKER');

SELECT ok(has_function_privilege('authenticated',
  'public.works_save_budget_version(uuid,uuid,uuid,text,text,text,uuid,jsonb)', 'EXECUTE')
  AND NOT has_function_privilege('anon',
  'public.works_save_budget_version(uuid,uuid,uuid,text,text,text,uuid,jsonb)', 'EXECUTE'),
  'Only authenticated users can execute the public RPC');

SELECT ok(has_function_privilege('authenticated',
  'private.works_save_budget_version(uuid,uuid,uuid,text,text,text,uuid,jsonb)', 'EXECUTE')
  AND NOT has_function_privilege('anon',
  'private.works_save_budget_version(uuid,uuid,uuid,text,text,text,uuid,jsonb)', 'EXECUTE'),
  'Private implementation is not executable by anon');

SELECT ok(NOT has_table_privilege('authenticated','public.obras_orcamento_linhas','INSERT')
  AND NOT has_table_privilege('authenticated','public.obras_orcamento_linhas','UPDATE')
  AND NOT has_table_privilege('authenticated','public.obras_orcamento_linhas','DELETE')
  AND NOT has_table_privilege('authenticated','public.obras_orcamento_versoes','UPDATE')
  AND NOT has_table_privilege('authenticated','public.obras_orcamento_eventos','INSERT'),
  'Budget lines, versions and audit events remain unwritable directly');

SELECT ok(position('FOR UPDATE' IN pg_get_functiondef(
  'private.works_save_budget_version(uuid,uuid,uuid,text,text,text,uuid,jsonb)'::regprocedure
)) > 0, 'Budget and current version are locked to serialize concurrent edits');

SELECT ok(position('alteracao_material' IN pg_get_functiondef(
  'private.works_save_budget_version(uuid,uuid,uuid,text,text,text,uuid,jsonb)'::regprocedure
)) > 0, 'New versions are conservatively marked as material changes');

SELECT ok(position('pendente_aprovacao' IN pg_get_functiondef(
  'private.works_save_budget_version(uuid,uuid,uuid,text,text,text,uuid,jsonb)'::regprocedure
)) > 0, 'Versions awaiting approval cannot be edited');

SELECT ok(
  NOT private.works_budget_change_is_material(
    '{"titulo":"Orçamento","entidade_proponente":"Empresa","modo_preco":"sem_iva","taxa_iva_predefinida_id":"11111111-1111-1111-1111-111111111111","base_tributavel":100,"total_iva":23,"total_com_iva":123,"linhas":[{"ordem":0,"descricao":"Pintura","quantidade":1,"unidade":"un","preco_unitario":100,"referencia":"A","rubrica":"Pintura"}]}'::jsonb,
    '{"titulo":"Orçamento","entidade_proponente":"Empresa","modo_preco":"sem_iva","taxa_iva_predefinida_id":"11111111-1111-1111-1111-111111111111","base_tributavel":100,"total_iva":23,"total_com_iva":123,"linhas":[{"ordem":0,"descricao":"Pintura","quantidade":1,"unidade":"un","preco_unitario":100,"referencia":"B","rubrica":"Acabamentos"}]}'::jsonb
  ),
  'Reference and rubric metadata changes are non-material'
);

SELECT ok(
  private.works_budget_change_is_material(
    '{"titulo":"Orçamento","linhas":[{"ordem":0,"descricao":"Pintura","quantidade":1,"unidade":"un","preco_unitario":100,"referencia":"A","rubrica":"Pintura"}]}'::jsonb,
    '{"titulo":"Orçamento","linhas":[{"ordem":0,"descricao":"Pintura exterior","quantidade":1,"unidade":"un","preco_unitario":100,"referencia":"A","rubrica":"Pintura"}]}'::jsonb
  ),
  'Description changes are material'
);

SELECT ok(
  private.works_budget_change_is_material(
    '{"titulo":"Orçamento","base_tributavel":100,"linhas":[]}'::jsonb,
    '{"titulo":"Orçamento revisto","base_tributavel":100,"linhas":[]}'::jsonb
  ),
  'Commercial header changes are material'
);

SELECT ok(
  position('aprovacao_herdada_de_versao_id' IN pg_get_functiondef(
    'private.works_save_budget_version(uuid,uuid,uuid,text,text,text,uuid,jsonb)'::regprocedure
  )) > 0
  AND position('v_previous.estado <> ''aprovado''' IN pg_get_functiondef(
    'private.works_save_budget_version(uuid,uuid,uuid,text,text,text,uuid,jsonb)'::regprocedure
  )) > 0,
  'Only changes from an approved version can inherit approval; rejected versions remain material'
);

SELECT * FROM finish();
ROLLBACK;

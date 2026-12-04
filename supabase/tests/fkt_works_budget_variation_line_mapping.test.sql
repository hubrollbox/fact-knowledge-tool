-- FKT Works #139: schema contract for explicit less-work line mapping.
-- Behavioural consolidation tests are added with the transactional consolidation RPC.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(9);

SELECT has_table('public','obras_orcamento_variacao_linhas',
  'Less-work variation line mapping table exists');
SELECT has_column('public','obras_orcamento_variacao_linhas','linha_variacao_id',
  'Mapping identifies the variation budget line');
SELECT has_column('public','obras_orcamento_variacao_linhas','linha_contratual_base_id',
  'Mapping identifies the contractual base line');
SELECT has_column('public','obras_orcamento_variacao_linhas','operacao',
  'Mapping distinguishes partial reduction from integral removal');
SELECT has_column('public','obras_orcamento_variacao_linhas','quantidade_reduzir',
  'Partial reduction stores its explicit quantity');
SELECT has_trigger('public','obras_orcamento_variacao_linhas',
  'obras_orcamento_variacao_linhas_validar',
  'Mapping writes pass through a validation trigger');
SELECT ok(NOT has_table_privilege('authenticated','public.obras_orcamento_variacao_linhas','INSERT')
  AND NOT has_table_privilege('authenticated','public.obras_orcamento_variacao_linhas','UPDATE')
  AND has_table_privilege('authenticated','public.obras_orcamento_variacao_linhas','SELECT'),
  'Authenticated users can read mappings but cannot write them directly');
SELECT ok(position('v_linha_variacao.quantidade IS DISTINCT FROM NEW.quantidade_reduzir' IN pg_get_functiondef(
  'private.validar_obras_orcamento_variacao_linha()'::regprocedure
)) > 0
  AND position('v_linha_variacao.preco_unitario IS DISTINCT FROM v_linha_base.preco_unitario' IN pg_get_functiondef(
  'private.validar_obras_orcamento_variacao_linha()'::regprocedure
)) > 0,
  'Partial reduction quantity and base contractual pricing are validated');
SELECT ok(position('v_linha_variacao.quantidade IS DISTINCT FROM v_linha_base.quantidade' IN pg_get_functiondef(
  'private.validar_obras_orcamento_variacao_linha()'::regprocedure
)) > 0,
  'Integral removal must map the full base quantity');

SELECT * FROM finish();
ROLLBACK;

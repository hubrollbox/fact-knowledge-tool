-- FKT Works #139: contract-line lineage schema and validation contract.
-- Behavioural consolidation and cross-version accumulation tests follow with their RPC/read-path integration.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(12);

SELECT has_table('public','obras_orcamento_linhas_linhagem',
  'Contract line lineage table exists');
SELECT has_column('public','obras_orcamento_linhas_linhagem','versao_origem_id',
  'Lineage records the source contract version');
SELECT has_column('public','obras_orcamento_linhas_linhagem','versao_destino_id',
  'Lineage records the successor contract version');
SELECT has_column('public','obras_orcamento_linhas_linhagem','linha_origem_id',
  'Lineage records the source quantitative line');
SELECT has_column('public','obras_orcamento_linhas_linhagem','linha_destino_id',
  'Lineage records the successor line, nullable for removals');
SELECT has_column('public','obras_orcamento_linhas_linhagem','tipo_relacao',
  'Lineage distinguishes kept, reduced, redefined and removed lines');
SELECT has_trigger('public','obras_orcamento_linhas_linhagem',
  'obras_orcamento_linhas_linhagem_validar',
  'Lineage writes are validated against consecutive contract versions');
SELECT ok(NOT has_table_privilege('authenticated','public.obras_orcamento_linhas_linhagem','INSERT')
  AND NOT has_table_privilege('authenticated','public.obras_orcamento_linhas_linhagem','UPDATE')
  AND has_table_privilege('authenticated','public.obras_orcamento_linhas_linhagem','SELECT'),
  'Authenticated users can read lineage but cannot write it directly');
SELECT ok(position('v_target_version.versao_anterior_id IS DISTINCT FROM v_source_version.id' IN pg_get_functiondef(
  'private.validar_obras_orcamento_linhas_linhagem()'::regprocedure
)) > 0,
  'Lineage is restricted to the immediate successor version of the same budget');
SELECT ok(position('v_target.quantidade >= v_source.quantidade' IN pg_get_functiondef(
  'private.validar_obras_orcamento_linhas_linhagem()'::regprocedure
)) > 0,
  'A reduced line must have a lower quantity than its source');
SELECT ok(position('v_target.quantidade IS DISTINCT FROM v_source.quantidade' IN pg_get_functiondef(
  'private.validar_obras_orcamento_linhas_linhagem()'::regprocedure
)) > 0,
  'A kept line must preserve its quantity');
SELECT ok(position('NEW.tipo_relacao = ''eliminada''' IN pg_get_functiondef(
  'private.validar_obras_orcamento_linhas_linhagem()'::regprocedure
)) > 0,
  'An eliminated line has no successor line');

SELECT * FROM finish();
ROLLBACK;

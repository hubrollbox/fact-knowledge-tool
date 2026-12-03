-- FKT Works issue #139: measurements, reported execution and variations foundation.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(21);

SELECT has_table('public', 'obras_medicoes', 'Physical measurement headers exist');
SELECT has_table('public', 'obras_medicoes_linhas', 'Physical measurement lines exist');
SELECT has_table('public', 'obras_medicao_referencias', 'Measurements can reference visits, occurrences, actions and documents');
SELECT has_table('public', 'obras_execucoes', 'Reported execution has a separate header model');
SELECT has_table('public', 'obras_execucoes_linhas', 'Reported execution lines exist separately from measured lines');
SELECT has_table('public', 'obras_orcamento_variacoes', 'Additional and less work variations link to a contract version');
SELECT has_table('public', 'obras_orcamento_variacao_documentos', 'Variations support documentary evidence');
SELECT has_table('public', 'obras_medicao_eventos', 'Measurement audit history exists');
SELECT has_table('public', 'obras_execucao_eventos', 'Execution audit history exists');

SELECT ok(
  (SELECT bool_and(relrowsecurity) FROM pg_class
   WHERE oid = ANY (ARRAY[
     'public.obras_medicoes'::regclass,
     'public.obras_medicoes_linhas'::regclass,
     'public.obras_medicao_referencias'::regclass,
     'public.obras_execucoes'::regclass,
     'public.obras_execucoes_linhas'::regclass,
     'public.obras_orcamento_variacoes'::regclass,
     'public.obras_orcamento_variacao_documentos'::regclass,
     'public.obras_medicao_eventos'::regclass,
     'public.obras_execucao_eventos'::regclass
   ])),
  'All new measurement and execution tables have RLS enabled'
);

SELECT ok(
  NOT has_table_privilege('authenticated','public.obras_medicoes','INSERT')
  AND NOT has_table_privilege('authenticated','public.obras_medicoes','UPDATE')
  AND NOT has_table_privilege('authenticated','public.obras_medicoes_linhas','INSERT')
  AND NOT has_table_privilege('authenticated','public.obras_execucoes','INSERT')
  AND NOT has_table_privilege('authenticated','public.obras_orcamento_variacoes','INSERT')
  AND NOT has_table_privilege('authenticated','public.obras_medicao_eventos','UPDATE')
  AND NOT has_table_privilege('authenticated','public.obras_execucao_eventos','DELETE')
  AND has_table_privilege('authenticated','public.obras_medicoes','SELECT'),
  'Clients can read within RLS but cannot write outside transactional RPCs'
);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'obras_medicoes_contract_version_fkey')
  AND EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'obras_execucoes_contract_version_fkey')
  AND EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'obras_medicoes_linhas_budget_line_fkey')
  AND EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'obras_execucoes_linhas_budget_line_fkey'),
  'Measurement and execution rows are linked to budget versions and lines'
);

SELECT ok(
  NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'obras_medicoes_period_unique')
  AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'obras_execucoes_period_unique')
  AND EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'obras_medicoes_periodo_check')
  AND EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'obras_execucoes_periodo_check')
  AND EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'obras_medicoes_submission_shape_check')
  AND EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'obras_execucoes_report_shape_check')
  AND EXISTS (
    SELECT 1 FROM pg_index i
    JOIN pg_class c ON c.oid=i.indexrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname='obras_medicoes_active_period_unique'
      AND position('rejeitada' IN pg_get_expr(i.indpred, i.indrelid)) > 0
      AND position('cancelada' IN pg_get_expr(i.indpred, i.indrelid)) > 0
  )
  AND EXISTS (
    SELECT 1 FROM pg_index i
    JOIN pg_class c ON c.oid=i.indexrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname='obras_execucoes_active_period_unique'
      AND position('rejeitada' IN pg_get_expr(i.indpred, i.indrelid)) > 0
      AND position('cancelada' IN pg_get_expr(i.indpred, i.indrelid)) > 0
  ),
  'Only active measurement and execution periods are unique; rejected/cancelled records remain in history'
);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'obras_medicoes_linhas_validar' AND NOT tgisinternal)
  AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'obras_execucoes_linhas_validar' AND NOT tgisinternal)
  AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'obras_medicoes_validar_versao' AND NOT tgisinternal)
  AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'obras_execucoes_validar_versao' AND NOT tgisinternal),
  'Triggers validate the contract version and the referenced budget line'
);

SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid = 'private.validar_obras_medicao_linha()'::regprocedure)
  AND (SELECT prosecdef FROM pg_proc WHERE oid = 'private.validar_obras_execucao_linha()'::regprocedure)
  AND (SELECT prosecdef FROM pg_proc WHERE oid = 'private.validar_obras_medicao_versao_contratual()'::regprocedure)
  AND (SELECT prosecdef FROM pg_proc WHERE oid = 'private.validar_obras_execucao_versao_contratual()'::regprocedure),
  'Validation triggers execute in controlled SECURITY DEFINER functions'
);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'obras_medicao_referencias_one_target_check')
  AND EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'obras_orcamento_variacoes_budget_version_fkey')
  AND EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'obras_orcamento_variacao_documentos_document_fkey'),
  'References and variations preserve same-workspace evidence relationships'
);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'obras_medicoes_linhas_unique')
  AND EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'obras_execucoes_linhas_unique')
  AND EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'obras_orcamento_variacoes_unique'),
  'Duplicate line entries and duplicate variation-version links are prevented'
);

SELECT ok(
  NOT has_table_privilege('authenticated','public.obras_medicao_eventos','INSERT')
  AND NOT has_table_privilege('authenticated','public.obras_medicao_eventos','UPDATE')
  AND NOT has_table_privilege('authenticated','public.obras_medicao_eventos','DELETE')
  AND NOT has_table_privilege('authenticated','public.obras_execucao_eventos','INSERT')
  AND NOT has_table_privilege('authenticated','public.obras_execucao_eventos','UPDATE')
  AND NOT has_table_privilege('authenticated','public.obras_execucao_eventos','DELETE'),
  'Measurement and execution audit history is append-only for clients'
);

SELECT ok(
  position('b.tipo IN (''inicial'',''revisao'')' IN pg_get_functiondef(
    'private.validar_obras_orcamento_variacao()'::regprocedure
  )) > 0
  AND position('NEW.tipo_variacao' IN pg_get_functiondef(
    'private.validar_obras_orcamento_variacao()'::regprocedure
  )) > 0,
  'Variations must refer to an approved base contract and matching additional/less budget type'
);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'obras_medicoes_updated_at' AND NOT tgisinternal)
  AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'obras_execucoes_updated_at' AND NOT tgisinternal),
  'Measurement and execution headers maintain updated_at timestamps'
);

SELECT ok(
  position('v_line_type <> ''quantidade''' IN pg_get_functiondef(
    'private.validar_obras_medicao_linha()'::regprocedure
  )) > 0
  AND position('v_line_type <> ''quantidade''' IN pg_get_functiondef(
    'private.validar_obras_execucao_linha()'::regprocedure
  )) > 0,
  'Physical quantity and reported execution cannot be recorded against global-value lines'
);

SELECT * FROM finish();
ROLLBACK;

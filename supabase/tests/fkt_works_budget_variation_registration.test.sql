-- FKT Works #139: transactional registration of additional/less work variations.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(15);

SELECT has_function('public', 'works_register_budget_variation',
  ARRAY['uuid','uuid','uuid','uuid','uuid','text','uuid[]'],
  'Public variation registration RPC exists');
SELECT has_function('private', 'works_register_budget_variation',
  ARRAY['uuid','uuid','uuid','uuid','uuid','text','uuid[]'],
  'Private variation registration implementation exists');

SELECT ok((SELECT prosecdef FROM pg_proc WHERE oid =
  'private.works_register_budget_variation(uuid,uuid,uuid,uuid,uuid,text,uuid[])'::regprocedure),
  'Private implementation uses SECURITY DEFINER');
SELECT ok(NOT (SELECT prosecdef FROM pg_proc WHERE oid =
  'public.works_register_budget_variation(uuid,uuid,uuid,uuid,uuid,text,uuid[])'::regprocedure),
  'Public wrapper uses SECURITY INVOKER');

SELECT ok(has_function_privilege('authenticated',
  'public.works_register_budget_variation(uuid,uuid,uuid,uuid,uuid,text,uuid[])', 'EXECUTE')
  AND NOT has_function_privilege('anon',
  'public.works_register_budget_variation(uuid,uuid,uuid,uuid,uuid,text,uuid[])', 'EXECUTE'),
  'Only authenticated users can execute the public RPC');
SELECT ok(has_function_privilege('authenticated',
  'private.works_register_budget_variation(uuid,uuid,uuid,uuid,uuid,text,uuid[])', 'EXECUTE')
  AND NOT has_function_privilege('anon',
  'private.works_register_budget_variation(uuid,uuid,uuid,uuid,uuid,text,uuid[])', 'EXECUTE'),
  'Private implementation is restricted to authenticated callers');

SELECT ok(NOT has_table_privilege('authenticated','public.obras_orcamento_variacoes','INSERT')
  AND NOT has_table_privilege('authenticated','public.obras_orcamento_variacoes','UPDATE')
  AND NOT has_table_privilege('authenticated','public.obras_orcamento_variacao_documentos','INSERT')
  AND NOT has_table_privilege('authenticated','public.obras_orcamento_variacao_documentos','DELETE'),
  'Variation and evidence tables remain unwritable directly');

SELECT ok(position('private.obras_can_write(p_workspace_id)' IN pg_get_functiondef(
  'private.works_register_budget_variation(uuid,uuid,uuid,uuid,uuid,text,uuid[])'::regprocedure
)) > 0, 'RPC checks workspace write permission');

SELECT ok(position('base.approved_version_id = v.id' IN pg_get_functiondef(
  'private.works_register_budget_variation(uuid,uuid,uuid,uuid,uuid,text,uuid[])'::regprocedure
)) > 0
  AND position('v.estado = ''aprovado''' IN pg_get_functiondef(
    'private.works_register_budget_variation(uuid,uuid,uuid,uuid,uuid,text,uuid[])'::regprocedure
  )) > 0,
  'Variation must reference the currently approved initial/revision contract version');

SELECT ok(position('v_budget_current_version_id IS DISTINCT FROM p_versao_orcamento_id' IN pg_get_functiondef(
  'private.works_register_budget_variation(uuid,uuid,uuid,uuid,uuid,text,uuid[])'::regprocedure
)) > 0
  AND position('v.estado = ''rascunho''' IN pg_get_functiondef(
    'private.works_register_budget_variation(uuid,uuid,uuid,uuid,uuid,text,uuid[])'::regprocedure
  )) > 0,
  'Variation must be linked to the current draft version of its additional/less budget');

SELECT ok(position('cardinality(p_documento_versao_ids) = 0' IN pg_get_functiondef(
  'private.works_register_budget_variation(uuid,uuid,uuid,uuid,uuid,text,uuid[])'::regprocedure
)) > 0
  AND position('v_evidence_count <> cardinality(p_documento_versao_ids)' IN pg_get_functiondef(
    'private.works_register_budget_variation(uuid,uuid,uuid,uuid,uuid,text,uuid[])'::regprocedure
  )) > 0,
  'At least one unique evidence document from the same work is mandatory');

SELECT ok(position('length(btrim(p_justificacao)) NOT BETWEEN 1 AND 4000' IN pg_get_functiondef(
  'private.works_register_budget_variation(uuid,uuid,uuid,uuid,uuid,text,uuid[])'::regprocedure
)) > 0, 'A non-empty bounded justification is mandatory');

SELECT ok(position('FOR SHARE OF base, v' IN pg_get_functiondef(
  'private.works_register_budget_variation(uuid,uuid,uuid,uuid,uuid,text,uuid[])'::regprocedure
)) > 0
  AND position('FOR UPDATE' IN pg_get_functiondef(
    'private.works_register_budget_variation(uuid,uuid,uuid,uuid,uuid,text,uuid[])'::regprocedure
  )) > position('FOR SHARE OF base, v' IN pg_get_functiondef(
    'private.works_register_budget_variation(uuid,uuid,uuid,uuid,uuid,text,uuid[])'::regprocedure
  )),
  'Contract/base budget is locked before the variation budget to keep a consistent lock order');

SELECT ok(position('INSERT INTO public.obras_orcamento_variacoes' IN pg_get_functiondef(
  'private.works_register_budget_variation(uuid,uuid,uuid,uuid,uuid,text,uuid[])'::regprocedure
)) > 0
  AND position('INSERT INTO public.obras_orcamento_variacao_documentos' IN pg_get_functiondef(
    'private.works_register_budget_variation(uuid,uuid,uuid,uuid,uuid,text,uuid[])'::regprocedure
  )) > 0
  AND position('INSERT INTO public.obras_orcamento_eventos' IN pg_get_functiondef(
    'private.works_register_budget_variation(uuid,uuid,uuid,uuid,uuid,text,uuid[])'::regprocedure
  )) > 0
  AND EXISTS (SELECT 1 FROM pg_constraint
    WHERE conname = 'obras_orcamento_eventos_tipo_evento_check'
      AND pg_get_constraintdef(oid) LIKE '%variacao_registada%'),
  'Variation, evidence links and audit event are committed together');

SELECT * FROM finish();
ROLLBACK;

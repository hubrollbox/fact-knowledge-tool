CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(16);

SELECT has_function('public','works_update_measurement_draft',
  ARRAY['uuid','uuid','uuid','date','date','date','text','jsonb','jsonb'],
  'Public draft measurement update RPC exists');
SELECT has_function('public','works_update_execution_draft',
  ARRAY['uuid','uuid','uuid','date','date','date','text','jsonb'],
  'Public draft execution update RPC exists');

SELECT ok((SELECT prosecdef FROM pg_proc WHERE oid =
  'private.works_update_measurement_draft(uuid,uuid,uuid,date,date,date,text,jsonb,jsonb)'::regprocedure),
  'Measurement implementation is SECURITY DEFINER');
SELECT ok(NOT (SELECT prosecdef FROM pg_proc WHERE oid =
  'public.works_update_measurement_draft(uuid,uuid,uuid,date,date,date,text,jsonb,jsonb)'::regprocedure),
  'Measurement wrapper is SECURITY INVOKER');
SELECT ok((SELECT prosecdef FROM pg_proc WHERE oid =
  'private.works_update_execution_draft(uuid,uuid,uuid,date,date,date,text,jsonb)'::regprocedure),
  'Execution implementation is SECURITY DEFINER');
SELECT ok(NOT (SELECT prosecdef FROM pg_proc WHERE oid =
  'public.works_update_execution_draft(uuid,uuid,uuid,date,date,date,text,jsonb)'::regprocedure),
  'Execution wrapper is SECURITY INVOKER');

SELECT ok(has_function_privilege('authenticated',
  'public.works_update_measurement_draft(uuid,uuid,uuid,date,date,date,text,jsonb,jsonb)','EXECUTE')
  AND NOT has_function_privilege('anon',
  'public.works_update_measurement_draft(uuid,uuid,uuid,date,date,date,text,jsonb,jsonb)','EXECUTE')
  AND has_function_privilege('authenticated',
  'public.works_update_execution_draft(uuid,uuid,uuid,date,date,date,text,jsonb)','EXECUTE')
  AND NOT has_function_privilege('anon',
  'public.works_update_execution_draft(uuid,uuid,uuid,date,date,date,text,jsonb)','EXECUTE'),
  'Only authenticated users can execute the update RPCs');

SELECT ok(position('v_row.estado <> ''rascunho''' IN pg_get_functiondef(
  'private.works_update_measurement_draft(uuid,uuid,uuid,date,date,date,text,jsonb,jsonb)'::regprocedure
)) > 0 AND position('v_row.created_by <> v_actor' IN pg_get_functiondef(
  'private.works_update_measurement_draft(uuid,uuid,uuid,date,date,date,text,jsonb,jsonb)'::regprocedure
)) > 0,
  'Measurement editing is restricted to the author and draft state');
SELECT ok(position('v_row.estado <> ''rascunho''' IN pg_get_functiondef(
  'private.works_update_execution_draft(uuid,uuid,uuid,date,date,date,text,jsonb)'::regprocedure
)) > 0 AND position('v_row.created_by <> v_actor' IN pg_get_functiondef(
  'private.works_update_execution_draft(uuid,uuid,uuid,date,date,date,text,jsonb)'::regprocedure
)) > 0,
  'Execution editing is restricted to the author and draft state');

SELECT ok(position('private.obras_can_write(p_workspace_id)' IN pg_get_functiondef(
  'private.works_update_measurement_draft(uuid,uuid,uuid,date,date,date,text,jsonb,jsonb)'::regprocedure
)) > 0 AND position('private.obras_can_write(p_workspace_id)' IN pg_get_functiondef(
  'private.works_update_execution_draft(uuid,uuid,uuid,date,date,date,text,jsonb)'::regprocedure
)) > 0 AND position('v_profile' IN pg_get_functiondef(
  'private.works_update_measurement_draft(uuid,uuid,uuid,date,date,date,text,jsonb,jsonb)'::regprocedure
)) = 0 AND position('v_profile' IN pg_get_functiondef(
  'private.works_update_execution_draft(uuid,uuid,uuid,date,date,date,text,jsonb)'::regprocedure
)) = 0,
  'Both edits require Core workspace write permission, not a professional profile');

SELECT ok(position('FOR UPDATE' IN pg_get_functiondef(
  'private.works_update_measurement_draft(uuid,uuid,uuid,date,date,date,text,jsonb,jsonb)'::regprocedure
)) > 0 AND position('FOR UPDATE' IN pg_get_functiondef(
  'private.works_update_execution_draft(uuid,uuid,uuid,date,date,date,text,jsonb)'::regprocedure
)) > 0,
  'Both edits lock the draft row against concurrent changes');

SELECT ok(position('dados_anteriores' IN pg_get_functiondef(
  'private.works_update_measurement_draft(uuid,uuid,uuid,date,date,date,text,jsonb,jsonb)'::regprocedure
)) > 0 AND position('dados_novos' IN pg_get_functiondef(
  'private.works_update_measurement_draft(uuid,uuid,uuid,date,date,date,text,jsonb,jsonb)'::regprocedure
)) > 0,
  'Measurement edits preserve before/after snapshots in the event history');
SELECT ok(position('dados_anteriores' IN pg_get_functiondef(
  'private.works_update_execution_draft(uuid,uuid,uuid,date,date,date,text,jsonb)'::regprocedure
)) > 0 AND position('dados_novos' IN pg_get_functiondef(
  'private.works_update_execution_draft(uuid,uuid,uuid,date,date,date,text,jsonb)'::regprocedure
)) > 0,
  'Execution edits preserve before/after snapshots in the event history');

SELECT ok(EXISTS (SELECT 1 FROM pg_constraint
  WHERE conname='obras_medicao_eventos_tipo_evento_check'
    AND pg_get_constraintdef(oid) LIKE '%rascunho_editado%')
  AND EXISTS (SELECT 1 FROM pg_constraint
  WHERE conname='obras_execucao_eventos_tipo_evento_check'
    AND pg_get_constraintdef(oid) LIKE '%rascunho_editado%'),
  'Both event types allow draft-edit audit entries');

SELECT ok(position('DELETE FROM public.obras_medicoes_linhas' IN pg_get_functiondef(
  'private.works_update_measurement_draft(uuid,uuid,uuid,date,date,date,text,jsonb,jsonb)'::regprocedure
)) > 0 AND position('INSERT INTO public.obras_medicao_eventos' IN pg_get_functiondef(
  'private.works_update_measurement_draft(uuid,uuid,uuid,date,date,date,text,jsonb,jsonb)'::regprocedure
)) > 0,
  'Measurement line replacement and audit snapshot are transactional');
SELECT ok(position('DELETE FROM public.obras_execucoes_linhas' IN pg_get_functiondef(
  'private.works_update_execution_draft(uuid,uuid,uuid,date,date,date,text,jsonb)'::regprocedure
)) > 0 AND position('INSERT INTO public.obras_execucao_eventos' IN pg_get_functiondef(
  'private.works_update_execution_draft(uuid,uuid,uuid,date,date,date,text,jsonb)'::regprocedure
)) > 0,
  'Execution line replacement and audit snapshot are transactional');

SELECT * FROM finish();
ROLLBACK;

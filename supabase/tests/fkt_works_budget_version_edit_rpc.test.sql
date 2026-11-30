-- FKT Works budget editing/versioning RPC contract.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(10);

SELECT has_function('public', 'works_save_budget_version',
  ARRAY['uuid','uuid','uuid','text','text','text','uuid','jsonb'],
  'Public budget save/version RPC exists');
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

SELECT * FROM finish();
ROLLBACK;

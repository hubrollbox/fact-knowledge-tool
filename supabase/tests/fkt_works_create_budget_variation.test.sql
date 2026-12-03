CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(7);

SELECT has_function('public', 'works_create_budget_variation',
  ARRAY['uuid','uuid','text','text','text','text','uuid','jsonb','uuid','text','uuid[]'],
  'Public atomic variation budget RPC exists');
SELECT has_function('private', 'works_create_budget_variation',
  ARRAY['uuid','uuid','text','text','text','text','uuid','jsonb','uuid','text','uuid[]'],
  'Private atomic variation budget implementation exists');

SELECT ok((SELECT prosecdef FROM pg_proc WHERE oid =
  'private.works_create_budget_variation(uuid,uuid,text,text,text,text,uuid,jsonb,uuid,text,uuid[])'::regprocedure),
  'Private implementation uses SECURITY DEFINER');
SELECT ok(NOT (SELECT prosecdef FROM pg_proc WHERE oid =
  'public.works_create_budget_variation(uuid,uuid,text,text,text,text,uuid,jsonb,uuid,text,uuid[])'::regprocedure),
  'Public wrapper uses SECURITY INVOKER');

SELECT ok(has_function_privilege('authenticated',
  'public.works_create_budget_variation(uuid,uuid,text,text,text,text,uuid,jsonb,uuid,text,uuid[])', 'EXECUTE')
  AND NOT has_function_privilege('anon',
  'public.works_create_budget_variation(uuid,uuid,text,text,text,text,uuid,jsonb,uuid,text,uuid[])', 'EXECUTE'),
  'Only authenticated users can execute the public RPC');

SELECT ok(position('private.works_create_budget(' IN pg_get_functiondef(
  'private.works_create_budget_variation(uuid,uuid,text,text,text,text,uuid,jsonb,uuid,text,uuid[])'::regprocedure
)) > 0
  AND position('private.works_register_budget_variation(' IN pg_get_functiondef(
    'private.works_create_budget_variation(uuid,uuid,text,text,text,text,uuid,jsonb,uuid,text,uuid[])'::regprocedure
  )) > 0,
  'Budget creation and variation registration execute inside one database transaction');

SELECT ok(position('p_tipo NOT IN (''trabalhos_adicionais'', ''trabalhos_a_menos'')' IN pg_get_functiondef(
  'private.works_create_budget_variation(uuid,uuid,text,text,text,text,uuid,jsonb,uuid,text,uuid[])'::regprocedure
)) > 0,
  'Only additional/less work budget types are accepted');

SELECT * FROM finish();
ROLLBACK;

-- FKT Works transactional import confirmation contract.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(10);

SELECT has_function(
  'public', 'works_confirm_budget_import',
  ARRAY['uuid','uuid','uuid','boolean','text','text','text','text','uuid','jsonb','jsonb','jsonb'],
  'Public import confirmation RPC exists'
);
SELECT has_function(
  'private', 'works_confirm_budget_import',
  ARRAY['uuid','uuid','uuid','boolean','text','text','text','text','uuid','jsonb','jsonb','jsonb'],
  'Private transactional implementation exists'
);
SELECT ok(
  has_function_privilege(
    'authenticated',
    'public.works_confirm_budget_import(uuid,uuid,uuid,boolean,text,text,text,text,uuid,jsonb,jsonb,jsonb)',
    'EXECUTE'
  ),
  'Authenticated users can invoke the confirmation wrapper'
);
SELECT ok(
  NOT has_function_privilege(
    'anon',
    'public.works_confirm_budget_import(uuid,uuid,uuid,boolean,text,text,text,text,uuid,jsonb,jsonb,jsonb)',
    'EXECUTE'
  ),
  'Anonymous users cannot confirm imports'
);
SELECT ok(
  (SELECT prosecdef FROM pg_proc
   WHERE oid = 'private.works_confirm_budget_import(uuid,uuid,uuid,boolean,text,text,text,text,uuid,jsonb,jsonb,jsonb)'::regprocedure),
  'Private confirmation runs with a controlled SECURITY DEFINER boundary'
);
SELECT ok(
  position('p_confirmacao_humana IS DISTINCT FROM true' IN pg_get_functiondef(
    'private.works_confirm_budget_import(uuid,uuid,uuid,boolean,text,text,text,text,uuid,jsonb,jsonb,jsonb)'::regprocedure
  )) > 0,
  'Human confirmation is mandatory'
);
SELECT ok(
  position('FOR UPDATE' IN pg_get_functiondef(
    'private.works_confirm_budget_import(uuid,uuid,uuid,boolean,text,text,text,text,uuid,jsonb,jsonb,jsonb)'::regprocedure
  )) > 0,
  'Import row is locked to prevent duplicate concurrent confirmations'
);
SELECT ok(
  position('Subtotal divergente' IN pg_get_functiondef(
    'private.works_confirm_budget_import(uuid,uuid,uuid,boolean,text,text,text,text,uuid,jsonb,jsonb,jsonb)'::regprocedure
  )) > 0
  AND position('v_source_vat_rate' IN pg_get_functiondef(
    'private.works_confirm_budget_import(uuid,uuid,uuid,boolean,text,text,text,text,uuid,jsonb,jsonb,jsonb)'::regprocedure
  )) > 0,
  'Source subtotal and VAT rate are reconciled against server-calculated values'
);
SELECT ok(
  position('PDF permanece arquivado' IN pg_get_functiondef(
    'private.works_confirm_budget_import(uuid,uuid,uuid,boolean,text,text,text,text,uuid,jsonb,jsonb,jsonb)'::regprocedure
  )) = 0,
  'PDF imports are eligible for the same transactional confirmation boundary'
);
SELECT ok(
  position('v_source_total' IN pg_get_functiondef(
    'private.works_confirm_budget_import(uuid,uuid,uuid,boolean,text,text,text,text,uuid,jsonb,jsonb,jsonb)'::regprocedure
  )) > 0
  AND position('Total da importação divergente' IN pg_get_functiondef(
    'private.works_confirm_budget_import(uuid,uuid,uuid,boolean,text,text,text,text,uuid,jsonb,jsonb,jsonb)'::regprocedure
  )) > 0,
  'Source and server totals are reconciled after all imported lines'
);

SELECT * FROM finish();
ROLLBACK;

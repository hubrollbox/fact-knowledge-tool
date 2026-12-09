-- FKT Works #139: transactional measurement and execution RPC contracts.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(31);

SELECT has_function('public','works_create_measurement',ARRAY['uuid','uuid','uuid','uuid','date','date','date','text','jsonb','jsonb']);
SELECT has_function('public','works_submit_measurement',ARRAY['uuid','uuid','uuid']);
SELECT has_function('public','works_decide_measurement',ARRAY['uuid','uuid','uuid','text','text']);
SELECT has_function('public','works_create_execution',ARRAY['uuid','uuid','uuid','uuid','date','date','date','text','jsonb']);
SELECT has_function('public','works_submit_execution',ARRAY['uuid','uuid','uuid']);
SELECT has_function('public','works_decide_execution',ARRAY['uuid','uuid','uuid','text','text']);

SELECT ok(NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.works_create_measurement(uuid,uuid,uuid,uuid,date,date,date,text,jsonb,jsonb)'::regprocedure),'Measurement public wrapper is SECURITY INVOKER');
SELECT ok(NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.works_submit_measurement(uuid,uuid,uuid)'::regprocedure),'Measurement submit wrapper is SECURITY INVOKER');
SELECT ok(NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.works_decide_measurement(uuid,uuid,uuid,text,text)'::regprocedure),'Measurement decision wrapper is SECURITY INVOKER');
SELECT ok(NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.works_create_execution(uuid,uuid,uuid,uuid,date,date,date,text,jsonb)'::regprocedure),'Execution public wrapper is SECURITY INVOKER');
SELECT ok(NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.works_submit_execution(uuid,uuid,uuid)'::regprocedure),'Execution submit wrapper is SECURITY INVOKER');
SELECT ok(NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.works_decide_execution(uuid,uuid,uuid,text,text)'::regprocedure),'Execution decision wrapper is SECURITY INVOKER');

SELECT ok((SELECT prosecdef AND proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid='private.works_create_measurement(uuid,uuid,uuid,uuid,date,date,date,text,jsonb,jsonb)'::regprocedure),'Measurement creation implementation is protected');
SELECT ok((SELECT prosecdef AND proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid='private.works_submit_measurement(uuid,uuid,uuid)'::regprocedure),'Measurement submission implementation is protected');
SELECT ok((SELECT prosecdef AND proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid='private.works_decide_measurement(uuid,uuid,uuid,text,text)'::regprocedure),'Measurement decision implementation is protected');
SELECT ok((SELECT prosecdef AND proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid='private.works_create_execution(uuid,uuid,uuid,uuid,date,date,date,text,jsonb)'::regprocedure),'Execution creation implementation is protected');
SELECT ok((SELECT prosecdef AND proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid='private.works_submit_execution(uuid,uuid,uuid)'::regprocedure),'Execution submission implementation is protected');
SELECT ok((SELECT prosecdef AND proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid='private.works_decide_execution(uuid,uuid,uuid,text,text)'::regprocedure),'Execution decision implementation is protected');

SELECT ok(has_function_privilege('authenticated','public.works_create_measurement(uuid,uuid,uuid,uuid,date,date,date,text,jsonb,jsonb)','EXECUTE') AND NOT has_function_privilege('anon','public.works_create_measurement(uuid,uuid,uuid,uuid,date,date,date,text,jsonb,jsonb)','EXECUTE'),'Only authenticated can call measurement creation');
SELECT ok(has_function_privilege('authenticated','public.works_submit_measurement(uuid,uuid,uuid)','EXECUTE') AND NOT has_function_privilege('anon','public.works_submit_measurement(uuid,uuid,uuid)','EXECUTE'),'Only authenticated can submit measurements');
SELECT ok(has_function_privilege('authenticated','public.works_decide_measurement(uuid,uuid,uuid,text,text)','EXECUTE') AND NOT has_function_privilege('anon','public.works_decide_measurement(uuid,uuid,uuid,text,text)','EXECUTE'),'Only authenticated can decide measurements');
SELECT ok(has_function_privilege('authenticated','public.works_create_execution(uuid,uuid,uuid,uuid,date,date,date,text,jsonb)','EXECUTE') AND NOT has_function_privilege('anon','public.works_create_execution(uuid,uuid,uuid,uuid,date,date,date,text,jsonb)','EXECUTE'),'Only authenticated can create execution reports');
SELECT ok(has_function_privilege('authenticated','public.works_submit_execution(uuid,uuid,uuid)','EXECUTE') AND NOT has_function_privilege('anon','public.works_submit_execution(uuid,uuid,uuid)','EXECUTE'),'Only authenticated can submit execution reports');
SELECT ok(has_function_privilege('authenticated','public.works_decide_execution(uuid,uuid,uuid,text,text)','EXECUTE') AND NOT has_function_privilege('anon','public.works_decide_execution(uuid,uuid,uuid,text,text)','EXECUTE'),'Only authenticated can decide execution reports');

SELECT ok(NOT has_table_privilege('authenticated','public.obras_medicoes','INSERT')
 AND NOT has_table_privilege('authenticated','public.obras_medicoes','UPDATE')
 AND NOT has_table_privilege('authenticated','public.obras_medicoes_linhas','INSERT')
 AND NOT has_table_privilege('authenticated','public.obras_execucoes','INSERT')
 AND NOT has_table_privilege('authenticated','public.obras_execucoes_linhas','INSERT')
 AND NOT has_table_privilege('authenticated','public.obras_medicao_eventos','INSERT')
 AND NOT has_table_privilege('authenticated','public.obras_execucao_eventos','INSERT'),
 'Direct client writes remain blocked; transactional RPCs are the write surface');


SELECT ok(
  pg_get_functiondef('private.works_create_measurement(uuid,uuid,uuid,uuid,date,date,date,text,jsonb,jsonb)'::regprocedure)
    NOT LIKE '%obras_perfis_profissionais%',
  'Measurement creation uses Core write permission, not a legacy professional role'
);
SELECT ok(
  pg_get_functiondef('private.works_submit_measurement(uuid,uuid,uuid)'::regprocedure)
    NOT LIKE '%obras_perfis_profissionais%',
  'Measurement submission relies on workspace write permission and authorship'
);
SELECT ok(
  pg_get_functiondef('private.works_decide_measurement(uuid,uuid,uuid,text,text)'::regprocedure)
    NOT LIKE '%obras_perfis_profissionais%'
    AND pg_get_functiondef('private.works_decide_measurement(uuid,uuid,uuid,text,text)'::regprocedure)
      LIKE '%obras_orcamento_aprovadores%',
  'Measurement decision requires explicit approver assignment, not a Fiscal profile'
);
SELECT ok(
  pg_get_functiondef('private.works_create_execution(uuid,uuid,uuid,uuid,date,date,date,text,jsonb)'::regprocedure)
    NOT LIKE '%obras_perfis_profissionais%',
  'Execution creation uses Core write permission, not a legacy professional role'
);
SELECT ok(
  pg_get_functiondef('private.works_submit_execution(uuid,uuid,uuid)'::regprocedure)
    NOT LIKE '%obras_perfis_profissionais%',
  'Execution submission relies on workspace write permission and authorship'
);
SELECT ok(
  pg_get_functiondef('private.works_decide_execution(uuid,uuid,uuid,text,text)'::regprocedure)
    NOT LIKE '%obras_perfis_profissionais%'
    AND pg_get_functiondef('private.works_decide_execution(uuid,uuid,uuid,text,text)'::regprocedure)
      LIKE '%obras_orcamento_aprovadores%',
  'Execution decision requires explicit approver assignment, not a Fiscal profile'
);

SELECT * FROM finish();
ROLLBACK;

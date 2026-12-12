-- FKT Core — modular workspace activation and onboarding foundation.
-- Run with: supabase test db
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(12);

SELECT has_table('public','workspace_modules','Tabela de módulos do workspace existe');
SELECT has_table('public','user_workspace_preferences','Preferência individual existe');
SELECT has_table('public','workspace_module_onboarding','Progresso de onboarding existe');

SELECT ok(
  (SELECT bool_and(relrowsecurity) FROM pg_class WHERE oid IN (
    'public.workspace_modules'::regclass,
    'public.user_workspace_preferences'::regclass,
    'public.workspace_module_onboarding'::regclass
  )),
  'RLS activa nas três tabelas'
);

SELECT ok(
  has_table_privilege('authenticated','public.workspace_modules','SELECT')
  AND has_table_privilege('authenticated','public.user_workspace_preferences','SELECT')
  AND has_table_privilege('authenticated','public.workspace_module_onboarding','SELECT'),
  'Utilizadores autenticados podem consultar o contexto do workspace'
);

SELECT ok(
  NOT has_table_privilege('anon','public.workspace_modules','SELECT')
  AND NOT has_table_privilege('anon','public.user_workspace_preferences','SELECT')
  AND NOT has_table_privilege('anon','public.workspace_module_onboarding','SELECT'),
  'Utilizadores anónimos não consultam dados de onboarding'
);

SELECT ok(
  to_regprocedure('public.create_fkt_workspace_with_profile(text,text,text,text,text,text,text)') IS NOT NULL
  AND to_regprocedure('public.select_workspace_module(uuid,text)') IS NOT NULL,
  'RPCs de criação e selecção de módulo existem'
);

SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid='public.create_fkt_workspace_with_profile(text,text,text,text,text,text,text)'::regprocedure)
  AND NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.select_workspace_module(uuid,text)'::regprocedure),
  'RPC de criação usa SECURITY DEFINER para escrita controlada do perfil; selecção de módulo mantém SECURITY INVOKER'
);

SELECT ok(
  NOT has_function_privilege('anon','public.create_fkt_workspace_with_profile(text,text,text,text,text,text,text)','EXECUTE')
  AND NOT has_function_privilege('anon','public.select_workspace_module(uuid,text)','EXECUTE'),
  'Utilizadores anónimos não executam RPCs de onboarding'
);

SELECT ok(
  has_function_privilege('authenticated','public.create_fkt_workspace_with_profile(text,text,text,text,text,text,text)','EXECUTE')
  AND has_function_privilege('authenticated','public.select_workspace_module(uuid,text)','EXECUTE'),
  'Utilizadores autenticados podem executar RPCs sujeitas às respectivas validações'
);

SELECT ok(
  position('_profile_type' in pg_get_functiondef('public.create_fkt_workspace_with_profile(text,text,text,text,text,text,text)'::regprocedure)) > 0
  AND position('core' in pg_get_functiondef('public.create_fkt_workspace_with_profile(text,text,text,text,text,text,text)'::regprocedure)) > 0,
  'Criação inicial limita-se ao workspace Core gratuito'
);

SELECT ok(
  position('workspace_module_onboarding' in pg_get_functiondef('public.create_fkt_workspace_with_profile(text,text,text,text,text,text,text)'::regprocedure)) > 0,
  'Criação inicial regista o onboarding do Core'
);

SELECT * FROM finish();
ROLLBACK;

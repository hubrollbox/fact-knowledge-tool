CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(20);

SELECT has_table('public', 'workspace_registration_profiles', 'Perfil de registo do workspace existe');
SELECT has_column('public', 'workspace_registration_profiles', 'profile_type', 'Tipo de utilizador guardado');
SELECT has_column('public', 'workspace_registration_profiles', 'tax_id', 'NIF guardado quando aplicável');
SELECT has_column('public', 'workspace_registration_profiles', 'registration_rules_version', 'Versão das regras de registo preserva perfis anteriores');
SELECT has_column('public', 'workspace_registration_profiles', 'professional_category', 'Categoria profissional guardada');
SELECT has_column('public', 'workspace_registration_profiles', 'trial_started_at', 'Início do período gratuito guardado');
SELECT has_column('public', 'workspace_registration_profiles', 'trial_expires_at', 'Fim do período gratuito guardado');

SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.workspace_registration_profiles'::regclass),
  'RLS activa no perfil de registo'
);

SELECT ok(
  has_table_privilege('authenticated', 'public.workspace_registration_profiles', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'public.workspace_registration_profiles', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public.workspace_registration_profiles', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public.workspace_registration_profiles', 'DELETE'),
  'Utilizadores autenticados só podem consultar o perfil; alterações passam pela RPC de criação'
);

SELECT ok(
  NOT has_table_privilege('anon', 'public.workspace_registration_profiles', 'SELECT')
  AND NOT has_table_privilege('anon', 'public.workspace_registration_profiles', 'INSERT'),
  'Utilizadores anónimos não acedem ao perfil'
);

SELECT ok(
  to_regprocedure('public.create_fkt_workspace_with_profile(text,text,text,text,text,text,text)') IS NOT NULL,
  'RPC de criação com perfil obrigatório existe'
);

SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid = 'public.create_fkt_workspace_with_profile(text,text,text,text,text,text,text)'::regprocedure),
  'RPC usa SECURITY DEFINER para impedir escrita directa na tabela'
);

SELECT ok(
  has_function_privilege('authenticated', 'public.create_fkt_workspace_with_profile(text,text,text,text,text,text,text)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.create_fkt_workspace_with_profile(text,text,text,text,text,text,text)', 'EXECUTE'),
  'RPC disponível apenas a utilizadores autenticados'
);

SELECT ok(
  NOT has_function_privilege('authenticated', 'public.create_workspace_with_module(text,text)', 'EXECUTE'),
  'RPC anterior sem perfil não pode contornar os novos campos obrigatórios'
);

SELECT ok(
  position('interval ''12 months''' in pg_get_functiondef('public.create_fkt_workspace_with_profile(text,text,text,text,text,text,text)'::regprocedure)) > 0
  AND position('current_step' in pg_get_functiondef('public.create_fkt_workspace_with_profile(text,text,text,text,text,text,text)'::regprocedure)) > 0,
  'Criação inicia o prazo de 12 meses e o passo seguinte do onboarding'
);

SELECT ok(
  position('profile_type = ''company''' in pg_get_constraintdef((SELECT oid FROM pg_constraint WHERE conname = 'workspace_registration_profile_required_fields' AND conrelid = 'public.workspace_registration_profiles'::regclass))) > 0,
  'Empresa exige NIF no constraint do perfil'
);

SELECT ok(
  position('profile_type = ''professional''' in pg_get_constraintdef((SELECT oid FROM pg_constraint WHERE conname = 'workspace_registration_profile_required_fields' AND conrelid = 'public.workspace_registration_profiles'::regclass))) > 0,
  'Profissional exige NIF no constraint do perfil'
);

SELECT ok(
  position('legal_representative_name' in pg_get_constraintdef((SELECT oid FROM pg_constraint WHERE conname = 'workspace_registration_profile_required_fields' AND conrelid = 'public.workspace_registration_profiles'::regclass))) > 0,
  'Nome do representante legal não é obrigatório por defeito'
);

SELECT ok(
  position('legal_representative_name IS NOT NULL' in pg_get_constraintdef(
    (SELECT oid FROM pg_constraint WHERE conname = 'workspace_registration_profile_required_fields'
      AND conrelid = 'public.workspace_registration_profiles'::regclass)
  )) = 0,
  'Nome do representante legal não é obrigatório por defeito'
);

SELECT ok(
  (SELECT column_default LIKE '%2%' FROM information_schema.columns
   WHERE table_schema = 'public' AND table_name = 'workspace_registration_profiles'
     AND column_name = 'registration_rules_version'),
  'Novos perfis usam a versão 2 das regras de registo'
);

SELECT * FROM finish();
ROLLBACK;

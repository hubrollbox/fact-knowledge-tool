CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(16);

SELECT has_table('private', 'workspace_core_trial_audit', 'Histórico privado de prorrogações do Core existe');
SELECT has_function('public', 'fkt_global_admin_core_trial_audit_list', ARRAY[]::text[], 'RPC de consulta do histórico de prorrogações existe');
SELECT has_function('private', 'create_workspace_core_trial_countdown', ARRAY[]::text[], 'Função protegida de criação do countdown existe');
SELECT has_trigger('public', 'workspace_registration_profiles', 'workspace_core_trial_countdown_insert', 'A criação do perfil cria o countdown de sistema');
SELECT has_function('private', 'workspace_core_access_allowed', ARRAY['uuid'], 'Verificação de acesso ao Core existe');
SELECT has_function('public', 'fkt_core_access_status', ARRAY['uuid'], 'RPC de estado de acesso do Core existe');
SELECT has_function('public', 'fkt_global_admin_core_trials_list', ARRAY[]::text[], 'RPC de consulta administrativa dos períodos existe');
SELECT has_function('public', 'fkt_global_admin_extend_core_trial', ARRAY['uuid', 'timestamp with time zone', 'text'], 'RPC de prorrogação administrativa existe');

SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid = 'private.workspace_core_access_allowed(uuid)'::regprocedure),
  'A verificação de acesso usa SECURITY DEFINER'
);

SELECT ok(
  position('wm.module_slug <> ''core''' in pg_get_functiondef('private.workspace_core_access_allowed(uuid)'::regprocedure)) > 0,
  'O próprio FKT Core não conta como subscrição operacional'
);

SELECT ok(
  position('trial_expires_at > clock_timestamp()' in pg_get_functiondef('private.workspace_core_access_allowed(uuid)'::regprocedure)) > 0,
  'O período gratuito é avaliado pela data de validade'
);

SELECT ok(
  has_function_privilege('authenticated', 'public.fkt_core_access_status(uuid)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.fkt_core_access_status(uuid)', 'EXECUTE'),
  'O estado de acesso só é consultável por utilizadores autenticados'
);

SELECT ok(
  has_function_privilege('authenticated', 'public.fkt_global_admin_extend_core_trial(uuid,timestamptz,text)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.fkt_global_admin_extend_core_trial(uuid,timestamptz,text)', 'EXECUTE'),
  'A RPC de prorrogação não é acessível anonimamente'
);

SELECT ok(
  position('private.is_fkt_global_admin()' in pg_get_functiondef('public.fkt_global_admin_extend_core_trial(uuid,timestamptz,text)'::regprocedure)) > 0,
  'A prorrogação valida o Administrador Global no servidor'
);

SELECT ok(
  position('workspace_core_trial_audit' in pg_get_functiondef('public.fkt_global_admin_extend_core_trial(uuid,timestamptz,text)'::regprocedure)) > 0,
  'A prorrogação regista o histórico administrativo'
);

SELECT ok(
  position('systemEvent' in pg_get_functiondef('public.fkt_global_admin_extend_core_trial(uuid,timestamptz,text)'::regprocedure)) > 0,
  'A prorrogação actualiza o countdown de sistema'
);

SELECT * FROM finish();
ROLLBACK;

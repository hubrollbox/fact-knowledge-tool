CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(13);

SELECT has_table('private', 'workspace_core_activity_state',
  'Estado privado de actividade do Core existe');
SELECT has_table('private', 'workspace_core_activity_reactivation_audit',
  'Auditoria privada de reactivação do Core existe');
SELECT has_function('private', 'workspace_core_activity_access_allowed', ARRAY['uuid'],
  'A elegibilidade por actividade existe');
SELECT has_function('public', 'fkt_global_admin_reactivate_core_access', ARRAY['uuid','text'],
  'A RPC de reactivação administrativa existe');
SELECT has_function('public', 'fkt_global_admin_inactive_core_workspaces_list', ARRAY[]::text[],
  'A lista de workspaces bloqueados existe');
SELECT has_function('public', 'fkt_core_access_status', ARRAY['uuid'],
  'A RPC de estado do Core continua disponível');
SELECT has_trigger('public', 'core_entities', 'fkt_core_activity_track',
  'As escritas Core actualizam a actividade funcional');

SELECT ok(
  position('workspace_core_activity_access_allowed' in pg_get_functiondef('private.workspace_core_access_allowed(uuid)'::regprocedure)) > 0
  AND position('trial_expires_at' in pg_get_functiondef('private.workspace_core_access_allowed(uuid)'::regprocedure)) = 0,
  'O helper usado pelas policies aplica a regra de actividade, não a validade antiga'
);
SELECT ok(
  has_function_privilege('authenticated', 'public.fkt_global_admin_reactivate_core_access(uuid,text)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.fkt_global_admin_reactivate_core_access(uuid,text)', 'EXECUTE'),
  'A RPC de reactivação só pode ser executada por sessões autenticadas'
);
SELECT ok(
  position('private.is_fkt_global_admin()' in pg_get_functiondef('public.fkt_global_admin_reactivate_core_access(uuid,text)'::regprocedure)) > 0
  AND position('workspace_core_activity_reactivation_audit' in pg_get_functiondef('public.fkt_global_admin_reactivate_core_access(uuid,text)'::regprocedure)) > 0,
  'A reactivação exige Administrador Global e regista auditoria'
);
SELECT ok(
  position('last_admin_reactivation_at' in pg_get_functiondef('public.fkt_global_admin_reactivate_core_access(uuid,text)'::regprocedure)) > 0
  AND position('last_functional_activity_at =' in pg_get_functiondef('public.fkt_global_admin_reactivate_core_access(uuid,text)'::regprocedure)) = 0,
  'A reactivação não falsifica a última actividade funcional'
);
SELECT ok(
  position('module_slug <> ''core''' in pg_get_functiondef('private.workspace_core_activity_access_allowed(uuid)'::regprocedure)) > 0,
  'Um módulo operacional activo mantém o Core acessível'
);
SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.workspace_registration_profiles'::regclass
      AND tgname = 'workspace_core_trial_countdown_insert'
      AND NOT tgisinternal
  ),
  'A criação de perfil já não gera countdown de trial'
);
SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM pg_proc
    WHERE oid = 'public.fkt_global_admin_extend_core_trial(uuid,timestamptz,text)'::regprocedure
  ),
  'A RPC de prorrogação do trial foi retirada'
);

SELECT * FROM finish();
ROLLBACK;

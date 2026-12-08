-- Structural contract for Owner-equivalent Global Admin access.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(12);
SELECT diag('workspace_can_read=' || pg_get_functiondef('private.workspace_can_read(uuid)'::regprocedure));
SELECT diag('workspace_can_write=' || pg_get_functiondef('private.workspace_can_write(uuid)'::regprocedure));
SELECT diag('can_manage_workspace_module=' || pg_get_functiondef('private.can_manage_workspace_module(uuid,text)'::regprocedure));
SELECT diag('workspaces_update_policy=' || (SELECT COALESCE(qual,'') || ' / ' || COALESCE(with_check,'') FROM pg_policies WHERE schemaname='public' AND tablename='workspaces' AND policyname='workspaces_update_owner'));
SELECT diag('workspace_modules_policy_count=' || (SELECT count(*)::text FROM pg_policies WHERE schemaname='public' AND tablename='workspace_modules' AND policyname IN ('workspace_modules_insert_owner','workspace_modules_update_owner','workspace_modules_delete_owner')));

SELECT ok(
  to_regprocedure('private.workspace_has_owner_access(uuid)') IS NOT NULL,
  'Existe um helper central para a autorização operacional equivalente ao Owner'
);

SELECT ok(
  pg_get_functiondef('private.workspace_has_owner_access(uuid)'::regprocedure)
    LIKE '%private.workspace_is_owner(_ws)%'
    AND pg_get_functiondef('private.workspace_has_owner_access(uuid)'::regprocedure)
      LIKE '%private.is_fkt_global_admin()%'
    AND pg_get_functiondef('private.workspace_has_owner_access(uuid)'::regprocedure)
      LIKE '%FROM public.workspaces w WHERE w.id = _ws%',
  'A autorização central deriva apenas da titularidade real ou da identidade Global Admin'
);

SELECT ok(
  pg_get_functiondef('private.workspace_role_for_current_user(uuid)'::regprocedure)
    LIKE '%THEN NULL%',
  'O Administrador Global não recebe um papel Core nem uma membership implícita'
);

SELECT ok(
  pg_get_functiondef('private.workspace_can_read(uuid)'::regprocedure)
    LIKE '%private.workspace_has_owner_access(_ws)%'
  AND pg_get_functiondef('private.workspace_can_write(uuid)'::regprocedure)
    LIKE '%private.workspace_has_owner_access(_ws)%',
  'Leitura e escrita usam a mesma autorização transversal'
);

SELECT ok(
  pg_get_functiondef('private.workspace_is_owner(uuid)'::regprocedure)
    NOT LIKE '%is_fkt_global_admin%',
  'O helper de titularidade continua estrito ao workspaces.user_id'
);

SELECT ok(
  pg_get_functiondef('private.can_manage_workspace_module(uuid,text)'::regprocedure)
    LIKE '%private.workspace_has_owner_access(_workspace_id)%'
    AND pg_get_functiondef('private.can_manage_workspace_module(uuid,text)'::regprocedure)
      LIKE '%private.is_fkt_global_admin()%',
  'A Administração Global pode gerir módulos sem depender de metadados Demo'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'workspaces'
      AND policyname = 'workspaces_update_owner'
      AND qual LIKE '%workspace_has_owner_access%'
      AND with_check LIKE '%workspace_has_owner_access%'
      AND with_check LIKE '%workspace_owner_id%'
  ),
  'A configuração do workspace é administrável sem permitir alteração de titularidade'
);

SELECT ok(
  (SELECT count(*) = 3 FROM pg_policies
   WHERE schemaname = 'public'
     AND tablename = 'workspace_modules'
     AND policyname IN (
       'workspace_modules_insert_owner',
       'workspace_modules_update_owner',
       'workspace_modules_delete_owner'
     )
     AND COALESCE(qual, with_check, '') LIKE '%workspace_has_owner_access%'),
  'As três operações RLS de gestão de módulos reconhecem a autorização global'
);

SELECT ok(
  to_regclass('private.fkt_global_admin_workspace_audit') IS NOT NULL
  AND NOT has_table_privilege('authenticated', 'private.fkt_global_admin_workspace_audit', 'SELECT')
  AND NOT has_table_privilege('anon', 'private.fkt_global_admin_workspace_audit', 'SELECT'),
  'A auditoria operacional é privada e não é consultável por sessões de aplicação'
);

SELECT ok(
  (SELECT count(*) = 10 FROM pg_trigger
   WHERE NOT tgisinternal
     AND tgname = 'audit_global_admin_workspace_operation'),
  'A auditoria está ligada às dez tabelas de administração operacional abrangidas'
);

SELECT ok(
  pg_get_functiondef('public.create_obras_acao_anexo(uuid,uuid,uuid,text,text,text,bigint,uuid)'::regprocedure)
    LIKE '%public.fkt_global_admins%'
    AND pg_get_functiondef('public.create_obras_acao_anexo(uuid,uuid,uuid,text,text,text,bigint,uuid)'::regprocedure)
      LIKE '%ga.user_id = _actor_id%',
  'O RPC de anexos Works reconhece a identidade Global Admin validada pela Edge Function'
);

SELECT ok(
  pg_get_functiondef('private.inspect_has_active_audit_assignment(uuid,text[])'::regprocedure)
    LIKE '%workspace_has_owner_access%'
    AND pg_get_functiondef('private.inspect_has_active_audit_assignment(uuid,text[])'::regprocedure)
      LIKE '%workspace_role_for_current_user%',
  'O Administrador Global herda no Inspect o acesso do Owner às atribuições de auditoria'
);

SELECT * FROM finish();
ROLLBACK;

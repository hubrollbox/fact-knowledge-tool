-- FKT Global Admin console: structural security contract.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(33);

SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.fkt_global_admin_audit'::regclass),
  'RLS está activa no histórico administrativo'
);

SELECT ok(
  has_table_privilege('authenticated', 'public.fkt_global_admin_audit', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'public.fkt_global_admin_audit', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public.fkt_global_admin_audit', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public.fkt_global_admin_audit', 'DELETE')
  AND NOT has_table_privilege('anon', 'public.fkt_global_admin_audit', 'SELECT'),
  'O histórico é apenas de leitura para authenticated e inacessível a anon'
);

SELECT ok(
  has_function_privilege('authenticated', 'public.fkt_global_admin_list()', 'EXECUTE')
  AND has_function_privilege('authenticated', 'public.fkt_global_admin_audit_list()', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.fkt_global_admin_add(text,text)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.fkt_global_admin_remove(text,text)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'private.fkt_global_admin_add(text,text)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'private.fkt_global_admin_remove(text,text)', 'EXECUTE'),
  'A leitura administrativa está disponível, mas não existe promoção ou remoção por RPC autenticada'
);

SELECT ok(
  NOT has_function_privilege('anon', 'public.fkt_global_admin_list()', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.fkt_global_admin_audit_list()', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.fkt_global_admin_add(text,text)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.fkt_global_admin_remove(text,text)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'private.fkt_global_admin_add(text,text)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'private.fkt_global_admin_remove(text,text)', 'EXECUTE'),
  'As RPCs administrativas não estão disponíveis a anon'
);

SELECT ok(
  NOT has_function_privilege('service_role', 'public.fkt_global_admin_add(text,text)', 'EXECUTE')
  AND NOT has_function_privilege('service_role', 'public.fkt_global_admin_remove(text,text)', 'EXECUTE')
  AND NOT has_function_privilege('service_role', 'private.fkt_global_admin_add(text,text)', 'EXECUTE')
  AND NOT has_function_privilege('service_role', 'private.fkt_global_admin_remove(text,text)', 'EXECUTE'),
  'Nem service_role pode promover ou remover a identidade única por estas RPCs'
);

SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid = 'private.fkt_global_admin_add(text,text)'::regprocedure)
  AND (SELECT prosecdef FROM pg_proc WHERE oid = 'private.fkt_global_admin_remove(text,text)'::regprocedure)
  AND NOT (SELECT prosecdef FROM pg_proc WHERE oid = 'public.fkt_global_admin_add(text,text)'::regprocedure)
  AND NOT (SELECT prosecdef FROM pg_proc WHERE oid = 'public.fkt_global_admin_remove(text,text)'::regprocedure),
  'As operações privilegiadas ficam no schema privado e as RPCs públicas são invoker'
);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'fkt_global_admin_audit' AND cmd = 'SELECT'),
  'O histórico tem policy de leitura protegida'
);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_proc WHERE oid = 'private.fkt_global_admin_remove(text,text)'::regprocedure),
  'A operação de remoção protegida contra eliminação do último administrador está instalada'
);


SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public'
      AND tablename = 'fkt_global_admins'
      AND indexname = 'fkt_global_admins_singleton_idx'
      AND indexdef ILIKE '%UNIQUE%'
  ),
  'A base de dados impede a existência de mais de um Administrador Global'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.fkt_global_admins'::regclass
      AND tgname = 'protect_fkt_global_admin_singleton'
      AND NOT tgisinternal
  ),
  'O Administrador Global provisionado não pode ser removido nem ter a identidade alterada'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.fkt_global_admins'::regclass
      AND tgname = 'enforce_fkt_global_admin_email_confirmation'
      AND NOT tgisinternal
  ),
  'A base de dados exige email confirmado para atribuir identidade Global Admin'
);

SELECT ok(
  position('email_confirmed_at' IN pg_get_functiondef('private.enforce_fkt_global_admin_email_confirmation()'::regprocedure)) > 0,
  'A validação consulta email_confirmed_at directamente em auth.users'
);

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at,email_confirmed_at)
VALUES
 ('a5760000-0000-4000-8000-000000000001','authenticated','authenticated','global-singleton-one@example.test','{}'::jsonb,now(),now(),now()),
 ('a5760000-0000-4000-8000-000000000002','authenticated','authenticated','global-singleton-two@example.test','{}'::jsonb,now(),now(),now()),
 ('a5760000-0000-4000-8000-000000000003','authenticated','authenticated','global-unverified@example.test','{}'::jsonb,now(),now(),NULL);
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.fkt_global_admins(user_id,created_by,note)
VALUES ('a5760000-0000-4000-8000-000000000001','a5760000-0000-4000-8000-000000000001','singleton behaviour test');

SELECT throws_ok(
 $q$INSERT INTO public.fkt_global_admins(user_id,created_by,note)
    VALUES ('a5760000-0000-4000-8000-000000000003','a5760000-0000-4000-8000-000000000003','unverified admin attempt')$q$,
 '42501','A conta tem de ter email confirmado para ser Administrador Global',
 'Uma conta sem email confirmado não pode receber o estatuto de Administrador Global'
);

SELECT throws_ok(
 $q$INSERT INTO public.fkt_global_admins(user_id,created_by,note)
    VALUES ('a5760000-0000-4000-8000-000000000002','a5760000-0000-4000-8000-000000000002','second admin attempt')$q$,
 '23505',NULL,
 'A segunda conta de Administrador Global é rejeitada pela BD'
);

SELECT throws_ok(
 $q$UPDATE public.fkt_global_admins
    SET user_id='a5760000-0000-4000-8000-000000000002'
    WHERE user_id='a5760000-0000-4000-8000-000000000001'$q$,
 'P0001','A identidade do Administrador Global não pode ser alterada por UPDATE',
 'A identidade do Administrador Global não pode ser alterada pela aplicação'
);

SELECT throws_ok(
 $q$DELETE FROM public.fkt_global_admins
    WHERE user_id='a5760000-0000-4000-8000-000000000001'$q$,
 'P0001','A plataforma tem de manter um Administrador Global',
 'A última conta de Administrador Global não pode ser removida'
);

SELECT is(
 (SELECT count(*)::integer FROM public.fkt_global_admins),
 1,
 'A BD mantém exactamente uma conta de Administrador Global após as tentativas negativas'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.workspace_members'::regclass
      AND conname = 'workspace_members_role_check'
      AND NOT convalidated
      AND pg_get_constraintdef(oid) LIKE '%owner%'
      AND pg_get_constraintdef(oid) LIKE '%editor%'
      AND pg_get_constraintdef(oid) LIKE '%viewer%'
      AND pg_get_constraintdef(oid) NOT LIKE '%admin%'
  ),
  'Novas memberships só aceitam Owner interno, Editor ou Viewer; dados admin antigos aguardam reconciliação'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.workspace_members'::regclass
      AND tgname = 'enforce_workspace_member_role_model'
      AND NOT tgisinternal
  ),
  'Owner é sempre o titular real e não pode ser atribuído a outro membro'
);

SELECT ok(
  pg_get_functiondef('private.enforce_workspace_member_role_model()'::regprocedure)
    LIKE '%O Administrador Global não pode ser membro de um workspace de cliente%',
  'O Administrador Global não pode receber memberships de workspaces de clientes'
);

SELECT ok(
  to_regclass('private.fkt_workspace_membership_reconciliation_audit') IS NOT NULL
  AND NOT has_table_privilege('authenticated','private.fkt_workspace_membership_reconciliation_audit','SELECT')
  AND NOT has_table_privilege('anon','private.fkt_workspace_membership_reconciliation_audit','SELECT'),
  'O histórico das memberships removidas é preservado numa tabela privada DBA-only'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.workspace_members'::regclass
      AND tgname = 'preserve_global_admin_workspace_membership'
      AND NOT tgisinternal
  ),
  'As memberships legadas do Administrador Global são preservadas, sem lhes atribuir autoridade'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.user_workspace_preferences'::regclass
      AND tgname = 'preserve_global_admin_workspace_preferences'
      AND NOT tgisinternal
  ),
  'As preferências de workspace do Administrador Global são preservadas'
);

SELECT ok(
  pg_get_functiondef('private.workspace_role_for_current_user(uuid)'::regprocedure)
    LIKE '%ga.user_id = (SELECT auth.uid())%'
    AND pg_get_functiondef('private.workspace_role_for_current_user(uuid)'::regprocedure)
      LIKE '%WHEN wm.role IN (''editor'', ''viewer'') THEN wm.role%',
  'O Global Admin e o papel legado admin não recebem qualquer papel Core'
);

SELECT ok(
  NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.workspace_role_for_user(uuid,uuid)'::regprocedure)
  AND pg_get_functiondef('public.workspace_role_for_user(uuid,uuid)'::regprocedure)
    LIKE '%SELECT private.workspace_role_for_current_user(_ws)%'
  AND NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.workspace_can_write(uuid,uuid)'::regprocedure)
  AND NOT has_function_privilege('authenticated','private.workspace_role_for_user(uuid,uuid)','EXECUTE'),
  'Os wrappers públicos mantêm semântica invoker e a consulta explícita de terceiros fica privada'
);

SELECT ok(
  pg_get_functiondef('private.inspect_assign_audit_role(uuid,uuid,text,timestamptz,timestamptz,text)'::regprocedure)
    LIKE '%ga.user_id = _user_id%'
    AND pg_get_functiondef('private.inspect_assign_audit_role(uuid,uuid,text,timestamptz,timestamptz,text)'::regprocedure)
      LIKE '%wm.role IN (''editor'', ''viewer'')%',
  'Global Admin e papel legado admin não qualificam como destinatários operacionais Inspect'
);

SELECT ok(
  position('''admin''' in pg_get_functiondef('private.validar_responsavel_obras_acao()'::regprocedure)) = 0,
  'A validação de responsáveis das acções Works não aceita o papel Core legado admin'
);

SELECT ok(
  position('''admin''' in pg_get_functiondef('private.notificar_comentario_obras_acao()'::regprocedure)) = 0,
  'As notificações Works não reconhecem o papel Core legado admin'
);

SELECT ok(
  position('''admin''' in pg_get_functiondef('public.create_obras_acao_anexo(uuid,uuid,uuid,text,text,text,bigint,uuid)'::regprocedure)) = 0,
  'O RPC de anexos Works não reconhece o papel Core legado admin'
);

SELECT ok(
  position('''admin''' in pg_get_functiondef('private.validar_obras_actividade()'::regprocedure)) = 0,
  'A validação de responsáveis Works não aceita o papel Core legado admin'
);

SELECT ok(
  position('''admin''' in pg_get_functiondef('private.inspect_can_manage_audit_templates(uuid)'::regprocedure)) = 0
  AND position('''admin''' in pg_get_functiondef('private.inspect_can_manage_establishment_membership(uuid,uuid,uuid,text,text)'::regprocedure)) = 0
  AND position('''admin''' in pg_get_functiondef('private.inspect_has_active_audit_assignment(uuid,text[])'::regprocedure)) = 0
  AND position('''admin''' in pg_get_functiondef('private.inspect_is_audit_workspace_manager(uuid)'::regprocedure)) = 0
  AND position('''admin''' in pg_get_functiondef('private.inspect_validate_establishment_timezone()'::regprocedure)) = 0
  AND position('Só o proprietário ou gerente pode definir o fuso horário' in pg_get_functiondef('private.inspect_validate_establishment_timezone()'::regprocedure)) > 0,
  'As funções Inspect não mantêm verificações do papel Core legado admin'
);

SELECT ok(
  position('''admin''' in pg_get_functiondef('private.obras_remover_foto_privileged(uuid,text)'::regprocedure)) = 0
  AND position('Apenas o Owner pode remover uma fotografia' in pg_get_functiondef('private.obras_remover_foto_privileged(uuid,text)'::regprocedure)) > 0,
  'A remoção de fotografias Works não mantém verificações do papel Core legado admin'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname IN ('public', 'storage')
      AND (
        (
          (
            position('workspace_members' in lower(coalesce(qual, ''))) > 0
            OR position('workspace_role_for_current_user' in lower(coalesce(qual, ''))) > 0
          )
          AND position('''admin''' in coalesce(qual, '')) > 0
        )
        OR (
          (
            position('workspace_members' in lower(coalesce(with_check, ''))) > 0
            OR position('workspace_role_for_current_user' in lower(coalesce(with_check, ''))) > 0
          )
          AND position('''admin''' in coalesce(with_check, '')) > 0
        )
      )
  ),
  'As policies RLS não concedem privilégios com base no papel legado admin'
);

SELECT * FROM finish();
ROLLBACK;

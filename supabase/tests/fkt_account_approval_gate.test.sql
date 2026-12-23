CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(25);

SELECT has_table('public', 'fkt_account_approvals', 'A tabela de estado de aprovação existe');
SELECT has_table('public', 'fkt_account_approval_audit', 'O histórico de decisões existe');
SELECT has_column('public', 'fkt_account_approval_audit', 'actor_email', 'O histórico guarda o email do autor como snapshot');
SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM pg_constraint c
    WHERE c.conrelid = 'public.fkt_account_approvals'::regclass
      AND c.contype = 'f'
      AND c.conkey @> ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = c.conrelid AND attname = 'reviewed_by')]
  ),
  'A referência histórica ao revisor não impede a eliminação da conta'
);
SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM pg_constraint c
    WHERE c.conrelid = 'public.fkt_account_approval_audit'::regclass
      AND c.contype = 'f'
      AND c.confrelid = 'auth.users'::regclass
  ),
  'O histórico não tem chaves estrangeiras para auth.users e sobrevive à eliminação das contas'
);
SELECT has_function('private', 'fkt_account_is_approved', ARRAY[]::text[], 'Existe o helper de autorização da conta');
SELECT has_function('public', 'fkt_account_access_status', ARRAY[]::text[], 'Existe a RPC de consulta do próprio estado');
SELECT has_function('public', 'fkt_global_admin_account_approvals_list', ARRAY[]::text[], 'Existe a listagem administrativa de contas pendentes');
SELECT has_function('public', 'fkt_global_admin_review_account', ARRAY['uuid', 'text', 'text'], 'Existe a RPC administrativa de aprovação/rejeição');
SELECT has_function('public', 'fkt_global_admin_account_approval_audit_list', ARRAY[]::text[], 'Existe a consulta do histórico de decisões');
SELECT ok(
  position('email_confirmed_at IS NULL' in pg_get_functiondef('public.fkt_global_admin_review_account(uuid,text,text)'::regprocedure)) > 0,
  'A aprovação exige confirmação prévia do email'
);
SELECT has_trigger('auth', 'users', 'fkt_account_approval_on_auth_user_created', 'Novas contas ficam pendentes por omissão');

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at,email_confirmed_at)
VALUES ('a5760000-0000-4000-8000-000000000091','authenticated','authenticated','account-approval-trigger@example.test','{}'::jsonb,now(),now(),now());

SELECT is(
  (SELECT status FROM public.fkt_account_approvals WHERE user_id = 'a5760000-0000-4000-8000-000000000091'),
  'pending',
  'Uma conta recém-criada fica pendente mesmo com email confirmado'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM auth.users u
    LEFT JOIN public.fkt_account_approvals a ON a.user_id = u.id
    WHERE a.user_id IS NULL
  ),
  'Todas as contas existentes têm um estado de aprovação persistido'
);

SELECT set_config('request.jwt.claims', '{"sub":"a5760000-0000-4000-8000-000000000091","role":"authenticated"}', true);
SELECT set_config('request.jwt.claim.sub', 'a5760000-0000-4000-8000-000000000091', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
SELECT set_config('request.path', '/rest/v1/rpc/fkt_account_access_status', true);
SELECT is(private.fkt_account_is_approved(), true, 'Uma conta pendente passa no gate de elegibilidade da conta');
SELECT lives_ok(
  $q$SELECT public.fkt_enforce_account_approval()$q$,
  'A conta pendente pode consultar o próprio estado de aprovação'
);
SELECT set_config('request.path', '/rest/v1/rpc/fkt_global_admin_review_account', true);
SELECT lives_ok(
  $q$SELECT public.fkt_enforce_account_approval()$q$,
  'O hook não bloqueia pedidos normais de uma conta pendente'
);
SELECT has_trigger('public', 'fkt_account_approval_audit', 'fkt_account_approval_audit_immutable', 'O histórico não pode ser alterado ou apagado');

SELECT ok(
  has_function_privilege('anon', 'public.fkt_enforce_account_approval()', 'EXECUTE')
  AND has_function_privilege('authenticated', 'public.fkt_enforce_account_approval()', 'EXECUTE')
  AND NOT EXISTS (
    SELECT 1
    FROM pg_proc p,
         LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) acl
    WHERE p.oid = 'public.fkt_enforce_account_approval()'::regprocedure
      AND acl.grantee = 0
      AND acl.privilege_type = 'EXECUTE'
  ),
  'O hook PostgREST só é executável pelos papéis da API'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_roles r
    WHERE r.rolname = 'authenticator'
      AND COALESCE(r.rolconfig, ARRAY[]::text[])
        @> ARRAY['pgrst.db_pre_request=public.fkt_enforce_account_approval']
  ),
  'O hook de aprovação está configurado no PostgREST'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND policyname = 'fkt_account_approval_gate'
  ),
  'A policy global restritiva de aprovação foi removida de todas as tabelas públicas'
);

SELECT ok(
  position('fkt_account_is_approved' in pg_get_functiondef('private.workspace_can_read(uuid)'::regprocedure)) > 0
  AND position('fkt_account_is_approved' in pg_get_functiondef('private.workspace_can_write(uuid)'::regprocedure)) > 0
  AND position('fkt_account_is_approved' in pg_get_functiondef('private.obras_can_read(uuid)'::regprocedure)) > 0
  AND position('fkt_account_is_approved' in pg_get_functiondef('private.obras_can_write(uuid)'::regprocedure)) > 0
  AND position('fkt_account_is_approved' in pg_get_functiondef('private.inspect_has_active_establishment_role(uuid,uuid,text[])'::regprocedure)) > 0
  AND position('fkt_account_is_approved' in pg_get_functiondef('private.inspect_has_active_audit_assignment(uuid,text[])'::regprocedure)) > 0
  AND position('fkt_account_is_approved' in pg_get_functiondef('private.obras_campo_pode_carregar_foto(uuid,uuid,uuid)'::regprocedure)) > 0,
  'Os helpers usados pelas políticas Storage dos módulos continuam a bloquear contas rejeitadas sem bloquear pendentes'
);

SELECT ok(
  (SELECT count(*) = 3 AND bool_and(
    position('fkt_account_is_approved' in COALESCE(qual, '') || COALESCE(with_check, '')) > 0
  )
   FROM pg_policies
   WHERE schemaname = 'storage' AND tablename = 'objects'
     AND policyname IN (
       'documentos_legacy_delete',
       'documentos_legacy_select',
       'documentos_legacy_update'
     ))
  AND NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'documentos_legacy_insert'
  ),
  'As políticas legacy preservam a elegibilidade da conta, mas não existe upload directo para documentos'
);

SELECT ok(
  (SELECT count(*) = 1 AND bool_and(
    position('fkt_account_is_approved' in COALESCE(qual, '') || COALESCE(with_check, '')) > 0
  )
   FROM pg_policies
   WHERE schemaname = 'storage' AND tablename = 'objects'
     AND policyname = 'fkt_support_files_read')
  AND position('false' in coalesce((SELECT with_check FROM pg_policies
    WHERE schemaname='storage' AND tablename='objects' AND policyname='fkt_support_files_insert'),'')) > 0,
  'A leitura dos anexos de suporte verifica a elegibilidade e o upload directo está desactivado pela quarentena'
);

SET LOCAL ROLE authenticated;
SELECT throws_ok(
  $q$INSERT INTO storage.objects (bucket_id, name)
     VALUES ('documentos', 'a5760000-0000-4000-8000-000000000091/dossier-direct-upload/test.pdf')$q$,
  '42501',
  NULL,
  'Uma conta autenticada não consegue inserir directamente ficheiros no bucket documentos'
);
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;

-- Regression coverage for account eligibility, Core trial and per-workspace module entitlements.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(28);

SELECT has_function('private', 'fkt_account_is_approved', ARRAY[]::text[],
  'O helper legado de elegibilidade da conta continua disponível');
SELECT has_function('public', 'fkt_enforce_account_approval', ARRAY[]::text[],
  'O hook PostgREST de bloqueio de contas rejeitadas continua disponível');
SELECT has_function('private', 'workspace_module_access_allowed', ARRAY['uuid','text'],
  'Existe um gate de activação de módulo por workspace');
SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    LEFT JOIN pg_policies p
      ON p.schemaname = n.nspname
     AND p.tablename = c.relname
     AND p.policyname = 'fkt_account_access_gate'
    WHERE c.relkind IN ('r','p')
      AND c.relrowsecurity
      AND n.nspname = 'public'
      AND c.relname NOT IN ('core_tasks', 'countdown_events', 'obras_taxas_iva')
      AND EXISTS (
        SELECT 1 FROM pg_policies p2
        WHERE p2.schemaname = 'public'
          AND p2.tablename = c.relname
          AND p2.permissive = 'PERMISSIVE'
      )
      AND p.policyname IS NULL
  )
  AND NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND policyname = 'fkt_account_approval_gate'
  ),
  'Todas as tabelas RLS públicas mantêm gate de elegibilidade, sem gate de aprovação global'
);
SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM information_schema.columns c
    JOIN pg_class pc ON pc.relname = c.table_name
    JOIN pg_namespace pn ON pn.oid = pc.relnamespace AND pn.nspname = c.table_schema
    WHERE c.table_schema = 'public'
      AND pc.relrowsecurity
      AND c.column_name = 'workspace_id'
      AND (
        c.table_name LIKE 'obras%'
        OR c.table_name LIKE 'juridico%'
        OR c.table_name LIKE 'perito%'
        OR c.table_name LIKE 'canil%'
        OR c.table_name LIKE 'dev%'
      )
      AND NOT EXISTS (
        SELECT 1 FROM pg_policies p
        WHERE p.schemaname = 'public'
          AND p.tablename = c.table_name
          AND p.policyname = 'fkt_module_access_gate'
      )
  )
  AND NOT EXISTS (
    SELECT 1
    FROM information_schema.columns c
    JOIN pg_class pc ON pc.relname = c.table_name
    JOIN pg_namespace pn ON pn.oid = pc.relnamespace AND pn.nspname = c.table_schema
    WHERE c.table_schema = 'public'
      AND pc.relrowsecurity
      AND c.column_name = 'inspect_organisation_id'
      AND c.table_name LIKE 'inspect_%'
      AND NOT EXISTS (
        SELECT 1 FROM pg_policies p
        WHERE p.schemaname = 'public'
          AND p.tablename = c.table_name
          AND p.policyname = 'fkt_module_access_gate'
      )
  )
  AND EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'inspect_organisations'
      AND policyname = 'fkt_module_access_gate'
  ),
  'As tabelas dos módulos mantêm gates de activação por workspace/organização'
);
SELECT ok(
  position('fkt_account_is_approved' in pg_get_functiondef('private.workspace_can_read(uuid)'::regprocedure)) > 0
  AND position('fkt_account_is_approved' in pg_get_functiondef('private.workspace_can_write(uuid)'::regprocedure)) > 0,
  'Os helpers de workspace continuam a validar a elegibilidade da conta e os papéis'
);
SELECT ok(
  position('trial_expires_at' in pg_get_functiondef('private.workspace_core_access_allowed(uuid)'::regprocedure)) > 0
  AND position('fkt_account_is_approved' in pg_get_functiondef('private.workspace_core_access_allowed(uuid)'::regprocedure)) = 0,
  'A validade do Core é avaliada separadamente do estado da conta'
);
SELECT has_function('private', 'workspace_module_is_active', ARRAY['uuid','text'],
  'O helper de módulo activo existente continua disponível');
SELECT has_function('private', 'inspect_is_organisation_module_active', ARRAY['uuid'],
  'O helper Inspect continua a validar organização e módulo activo');
SELECT has_function('private', 'inspect_workspace_module_access_allowed', ARRAY['uuid'],
  'Inspect tem um gate de módulo que preserva leitura histórica');
SELECT ok(
  position('workspace_modules' in pg_get_functiondef('private.inspect_is_organisation_module_active(uuid)'::regprocedure)) > 0
  AND position('w.modulo' in pg_get_functiondef('private.inspect_is_organisation_module_active(uuid)'::regprocedure)) = 0,
  'Inspect usa workspace_modules como fonte de verdade, sem fallback pelo campo legado'
);
SELECT diag(
  'obras_read=' || position('workspace_module_access_allowed' in pg_get_functiondef('private.obras_can_read(uuid)'::regprocedure)) ||
  ', obras_write=' || position('workspace_module_access_allowed' in pg_get_functiondef('private.obras_can_write(uuid)'::regprocedure)) ||
  ', public_obras_write=' || position('private.obras_can_write' in pg_get_functiondef('public.obras_can_write(uuid)'::regprocedure)) ||
  ', inspect_audit=' || position('inspect_workspace_module_access_allowed' in pg_get_functiondef('private.inspect_is_audit_workspace_member(uuid)'::regprocedure)) ||
  ', photo_remove=' || position('workspace_module_access_allowed' in pg_get_functiondef('private.obras_remover_foto_privileged(uuid,text)'::regprocedure))
);
SELECT ok(
  position('workspace_module_access_allowed' in pg_get_functiondef('private.obras_can_read(uuid)'::regprocedure)) > 0
  AND position('workspace_module_access_allowed' in pg_get_functiondef('private.obras_can_write(uuid)'::regprocedure)) > 0
  AND position('private.obras_can_write' in pg_get_functiondef('public.obras_can_write(uuid)'::regprocedure)) > 0,
  'Helpers Works e o alias público validam módulo activo'
);
SELECT ok(
  position('inspect_workspace_module_access_allowed' in pg_get_functiondef('private.inspect_is_audit_workspace_member(uuid)'::regprocedure)) > 0,
  'A autorização de pertença a auditorias Inspect exige o módulo activo'
);
SELECT ok(
  position('workspace_module_access_allowed' in pg_get_functiondef('public.transition_juridico_conclusao(uuid,text,text)'::regprocedure)) > 0,
  'A transição privilegiada de conclusões Lex exige módulo activo'
);
SELECT ok(
  position('workspace_module_access_allowed' in pg_get_functiondef('public.sincronizar_alertas_prazos_juridicos()'::regprocedure)) > 0,
  'A sincronização privilegiada de alertas Lex exige módulo activo'
);
SELECT ok(
  position('workspace_module_access_allowed' in pg_get_functiondef('private.obras_remover_foto_privileged(uuid,text)'::regprocedure)) > 0,
  'A remoção privilegiada de fotografias Works exige módulo activo'
);
SELECT ok(
  position('workspace_modules' in pg_get_functiondef('private.obras_taxas_iva_can_read()'::regprocedure)) > 0
  AND position('w.modulo' in pg_get_functiondef('private.obras_taxas_iva_can_read()'::regprocedure)) = 0,
  'A leitura das taxas Works também respeita workspace_modules'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'obras_fotos_module_access_gate'
      AND permissive = 'RESTRICTIVE'
  ),
  'Uploads e leituras no bucket obras-fotos exigem módulo Works activo'
);

INSERT INTO auth.users (id,aud,role,email,raw_user_meta_data,created_at,updated_at,email_confirmed_at)
VALUES
 ('a6130000-0000-4000-8000-000000000101','authenticated','authenticated','core-pending-access@example.test','{}'::jsonb,now(),now(),now()),
 ('a6130000-0000-4000-8000-000000000102','authenticated','authenticated','core-rejected-access@example.test','{}'::jsonb,now(),now(),now()),
 ('a6130000-0000-4000-8000-000000000103','authenticated','authenticated','core-missing-access@example.test','{}'::jsonb,now(),now(),now());

UPDATE public.fkt_account_approvals
SET status = 'rejected', reviewed_at = clock_timestamp(), reviewed_by = 'a6130000-0000-4000-8000-000000000102',
    review_note = 'Fixture de teste'
WHERE user_id = 'a6130000-0000-4000-8000-000000000102';

DELETE FROM public.fkt_account_approvals
WHERE user_id = 'a6130000-0000-4000-8000-000000000103';

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES
 ('a6130000-0000-4000-8000-000000000201','a6130000-0000-4000-8000-000000000101','core','Workspace módulo inactivo'),
 ('a6130000-0000-4000-8000-000000000202','a6130000-0000-4000-8000-000000000102','core','Workspace módulo activo'),
 ('a6130000-0000-4000-8000-000000000203','a6130000-0000-4000-8000-000000000103','obras','Workspace sem registo de módulo');

INSERT INTO public.workspace_modules (workspace_id,module_slug,is_active)
VALUES
 ('a6130000-0000-4000-8000-000000000201','obras',false),
 ('a6130000-0000-4000-8000-000000000202','obras',true);

SELECT is(
  (SELECT status FROM public.fkt_account_approvals WHERE user_id = 'a6130000-0000-4000-8000-000000000101'),
  'pending',
  'Uma conta nova mantém o estado pendente sem ficar bloqueada'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a6130000-0000-4000-8000-000000000101',true);
SELECT set_config('request.jwt.claim.role','authenticated',true);
SELECT set_config('request.path','/rest/v1/rpc/fkt_account_access_status',true);

SELECT ok(private.fkt_account_is_approved(),
  'Uma conta pendente passa no gate de elegibilidade da conta');
SELECT lives_ok($$SELECT public.fkt_enforce_account_approval()$$,
  'O hook permite uma conta pendente');
SELECT ok(NOT private.workspace_module_access_allowed('a6130000-0000-4000-8000-000000000201','obras'),
  'Uma conta pendente não acede a um módulo inactivo');
SELECT ok(private.workspace_module_access_allowed('a6130000-0000-4000-8000-000000000202','obras'),
  'O helper reconhece um módulo activo; membership continua a ser validada separadamente');
SELECT ok(NOT private.workspace_module_access_allowed('a6130000-0000-4000-8000-000000000203','obras'),
  'O campo legado workspaces.modulo não concede acesso sem workspace_modules');

SELECT set_config('request.jwt.claim.sub','a6130000-0000-4000-8000-000000000102',true);
SELECT ok(NOT private.fkt_account_is_approved(),
  'Uma conta explicitamente rejeitada continua bloqueada');
SELECT set_config('request.path','/rest/v1/rpc/fkt_account_access_status',true);
SELECT lives_ok($$SELECT public.fkt_enforce_account_approval()$$,
  'Uma conta rejeitada pode consultar apenas o próprio estado');
SELECT set_config('request.path','/rest/v1/rest/v1/workspaces',true);
SELECT throws_ok(
  $$SELECT public.fkt_enforce_account_approval()$$,
  '42501',
  'A conta não está autorizada a utilizar o FKT',
  'O hook bloqueia as restantes operações de uma conta rejeitada'
);

SELECT set_config('request.jwt.claim.sub','a6130000-0000-4000-8000-000000000103',true);
SELECT is(
  (SELECT status FROM public.fkt_account_access_status()),
  'rejected',
  'A ausência de estado persistido falha de forma segura'
);

SELECT * FROM finish();
ROLLBACK;

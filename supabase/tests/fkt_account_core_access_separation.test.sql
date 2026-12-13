-- Regression coverage for the separation of account eligibility, Core trial and modules.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(13);

SELECT has_function('private', 'fkt_account_is_approved', ARRAY[]::text[],
  'O helper legado de elegibilidade da conta continua disponível');
SELECT has_function('public', 'fkt_enforce_account_approval', ARRAY[]::text[],
  'O hook PostgREST de bloqueio de contas rejeitadas continua disponível');
SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND policyname = 'fkt_account_approval_gate'
  ),
  'As policies globais restritivas de aprovação foram removidas'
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
SELECT ok(
  position('wm.is_active' in pg_get_functiondef('private.workspace_module_is_active(uuid,text)'::regprocedure)) > 0,
  'A verificação de módulo activo continua independente'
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
  'Uma conta pendente pode utilizar o FKT Core');
SELECT lives_ok($$SELECT public.fkt_enforce_account_approval()$$,
  'O hook permite uma conta pendente');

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

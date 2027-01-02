CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id, aud, role, email, email_confirmed_at, created_at, updated_at)
VALUES
  ('a7090000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'audit-owner@example.test', now(), now(), now()),
  ('a7090000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'audit-invitee@example.test', now(), now(), now()),
  ('a7090000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'audit-member@example.test', now(), now(), now()),
  ('a7090000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'audit-global@example.test', now(), now(), now()),
  ('a7090000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'audit-other-owner@example.test', now(), now(), now()),
  ('a7090000-0000-4000-8000-000000000006', 'authenticated', 'authenticated', 'audit-other-member@example.test', now(), now(), now()),
  ('a7090000-0000-4000-8000-000000000007', 'authenticated', 'authenticated', 'audit-revoked-invitee@example.test', now(), now(), now());

UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE 'audit-%@example.test');

INSERT INTO public.fkt_global_admins (user_id, note)
VALUES ('a7090000-0000-4000-8000-000000000004', 'Fixture de auditoria global');

INSERT INTO public.workspaces (id, user_id, modulo, name)
VALUES (
  'b7090000-0000-4000-8000-000000000001',
  'a7090000-0000-4000-8000-000000000001',
  'core',
  'Workspace audit operation tests'
), (
  'b7090000-0000-4000-8000-000000000002',
  'a7090000-0000-4000-8000-000000000005',
  'core',
  'Workspace isolation target'
);

INSERT INTO public.workspace_members (workspace_id, user_id, role)
VALUES (
  'b7090000-0000-4000-8000-000000000001',
  'a7090000-0000-4000-8000-000000000003',
  'editor'
), (
  'b7090000-0000-4000-8000-000000000002',
  'a7090000-0000-4000-8000-000000000006',
  'editor'
);

INSERT INTO public.workspace_invites
  (id, workspace_id, invited_email, role, invited_by, status, token_hash, expires_at)
VALUES
  ('c7090000-0000-4000-8000-000000000001',
   'b7090000-0000-4000-8000-000000000001',
   'audit-invitee@example.test', 'viewer',
   'a7090000-0000-4000-8000-000000000001',
   'pending', repeat('f', 64), now() + interval '1 day'),
  ('c7090000-0000-4000-8000-000000000004',
   'b7090000-0000-4000-8000-000000000002',
   'other-workspace-invite@example.test', 'viewer',
   'a7090000-0000-4000-8000-000000000005',
   'pending', repeat('4', 64), now() + interval '1 day');

SELECT plan(28);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a7090000-0000-4000-8000-000000000001', true);

SELECT is(
  (SELECT count(*)::integer FROM public.workspace_members
   WHERE workspace_id = 'b7090000-0000-4000-8000-000000000001'),
  2,
  'Owner A consulta os membros do seu próprio workspace'
);
SELECT is(
  (SELECT count(*)::integer FROM public.workspace_members
   WHERE workspace_id = 'b7090000-0000-4000-8000-000000000002'),
  0,
  'Owner A não consegue consultar membros do workspace B'
);

SELECT set_config('request.jwt.claim.sub', 'a7090000-0000-4000-8000-000000000005', true);
SELECT is(
  (SELECT count(*)::integer FROM public.workspace_members
   WHERE workspace_id = 'b7090000-0000-4000-8000-000000000002'),
  2,
  'Owner B consulta os membros do seu próprio workspace'
);
SELECT is(
  (SELECT count(*)::integer FROM public.workspace_members
   WHERE workspace_id = 'b7090000-0000-4000-8000-000000000001'),
  0,
  'Owner B não consegue consultar membros do workspace A'
);
RESET ROLE;


SELECT ok(
  to_regclass('private.fkt_workspace_admin_operation_audit') IS NOT NULL,
  'Existe um registo privado de auditoria para membros e convites'
);

SELECT ok(
  NOT has_table_privilege('anon', 'private.fkt_workspace_admin_operation_audit', 'SELECT')
  AND NOT has_table_privilege('anon', 'private.fkt_workspace_admin_operation_audit', 'INSERT')
  AND NOT has_table_privilege('anon', 'private.fkt_workspace_admin_operation_audit', 'UPDATE')
  AND NOT has_table_privilege('anon', 'private.fkt_workspace_admin_operation_audit', 'DELETE')
  AND NOT has_table_privilege('anon', 'private.fkt_workspace_admin_operation_audit', 'TRUNCATE')
  AND NOT has_table_privilege('authenticated', 'private.fkt_workspace_admin_operation_audit', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'private.fkt_workspace_admin_operation_audit', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'private.fkt_workspace_admin_operation_audit', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'private.fkt_workspace_admin_operation_audit', 'DELETE')
  AND NOT has_table_privilege('authenticated', 'private.fkt_workspace_admin_operation_audit', 'TRUNCATE')
  AND NOT has_table_privilege('service_role', 'private.fkt_workspace_admin_operation_audit', 'SELECT')
  AND NOT has_table_privilege('service_role', 'private.fkt_workspace_admin_operation_audit', 'INSERT')
  AND NOT has_table_privilege('service_role', 'private.fkt_workspace_admin_operation_audit', 'UPDATE')
  AND NOT has_table_privilege('service_role', 'private.fkt_workspace_admin_operation_audit', 'DELETE')
  AND NOT has_table_privilege('service_role', 'private.fkt_workspace_admin_operation_audit', 'TRUNCATE'),
  'Nenhum papel de aplicação pode consultar ou alterar directamente a auditoria'
);

SELECT ok(
  has_function_privilege(
    'authenticated',
    'public.manage_core_workspace_admin_operation(uuid,text,jsonb)',
    'EXECUTE'
  )
  AND NOT has_function_privilege(
    'service_role',
    'public.manage_core_workspace_admin_operation(uuid,text,jsonb)',
    'EXECUTE'
  )
  AND NOT has_function_privilege(
    'anon',
    'public.manage_core_workspace_admin_operation(uuid,text,jsonb)',
    'EXECUTE'
  ),
  'A RPC de mutação só é executável por sessões autenticadas'
);

SET LOCAL ROLE authenticated;
SELECT throws_ok(
  $q$SELECT public.manage_core_workspace_admin_operation(
    'b7090000-0000-4000-8000-000000000001',
    'revoke',
    jsonb_build_object('invite_id', 'c7090000-0000-4000-8000-000000000002')
  )$q$,
  '42501',
  'Só o titular ou o Administrador Global pode gerir membros e convites',
  'A RPC rejeita chamadas sem identidade autenticada'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a7090000-0000-4000-8000-000000000001', true);
SELECT public.manage_core_workspace_admin_operation(
  'b7090000-0000-4000-8000-000000000001',
  'create',
  jsonb_build_object(
    'invite_id', 'c7090000-0000-4000-8000-000000000002',
    'email', 'new-invite@example.test',
    'role', 'editor',
    'expires_at', (now() + interval '7 days')::text
  )
);
RESET ROLE;

SELECT is(
  (SELECT status FROM public.workspace_invites
   WHERE id = 'c7090000-0000-4000-8000-000000000002'),
  'pending_delivery',
  'A criação do convite é feita pela RPC transaccional'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM private.fkt_workspace_admin_operation_audit
    WHERE actor_user_id = 'a7090000-0000-4000-8000-000000000001'
      AND workspace_id = 'b7090000-0000-4000-8000-000000000001'
      AND target_type = 'workspace_invite'
      AND target_id = 'c7090000-0000-4000-8000-000000000002'
      AND operation = 'create_pending_delivery'
      AND actor_authority = 'owner'
      AND new_data->>'status' = 'pending_delivery'
  ),
  'A criação regista actor, workspace, alvo e estado novo'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a7090000-0000-4000-8000-000000000001', true);
SELECT public.manage_core_workspace_admin_operation(
  'b7090000-0000-4000-8000-000000000001',
  'activate',
  jsonb_build_object('invite_id', 'c7090000-0000-4000-8000-000000000002', 'token_hash', repeat('1', 64))
);
RESET ROLE;

SELECT is(
  (SELECT status FROM public.workspace_invites
   WHERE id = 'c7090000-0000-4000-8000-000000000002'),
  'pending',
  'A activação do token actualiza o convite'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a7090000-0000-4000-8000-000000000001', true);
SELECT public.manage_core_workspace_admin_operation(
  'b7090000-0000-4000-8000-000000000001',
  'delivery_failed',
  jsonb_build_object('invite_id', 'c7090000-0000-4000-8000-000000000002')
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a7090000-0000-4000-8000-000000000001', true);
SELECT public.manage_core_workspace_admin_operation(
  'b7090000-0000-4000-8000-000000000001',
  'resend',
  jsonb_build_object('invite_id', 'c7090000-0000-4000-8000-000000000002', 'token_hash', repeat('2', 64))
);
RESET ROLE;

SELECT is(
  (SELECT status FROM public.workspace_invites
   WHERE id = 'c7090000-0000-4000-8000-000000000002'),
  'pending',
  'O reenvio reactiva o convite'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM private.fkt_workspace_admin_operation_audit
    WHERE target_id = 'c7090000-0000-4000-8000-000000000002'
      AND operation = 'resend'
  ),
  'O reenvio fica registado como operação distinta'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a7090000-0000-4000-8000-000000000004', true);
SELECT public.manage_core_workspace_admin_operation(
  'b7090000-0000-4000-8000-000000000001',
  'create',
  jsonb_build_object(
    'invite_id', 'c7090000-0000-4000-8000-000000000003',
    'email', 'audit-revoked-invitee@example.test',
    'role', 'viewer',
    'expires_at', (now() + interval '7 days')::text
  )
);
RESET ROLE;

SELECT ok(
  EXISTS (
    SELECT 1 FROM private.fkt_workspace_admin_operation_audit
    WHERE actor_user_id = 'a7090000-0000-4000-8000-000000000004'
      AND actor_authority = 'global_admin'
      AND target_id = 'c7090000-0000-4000-8000-000000000003'
      AND operation = 'create_pending_delivery'
  ),
  'A auditoria distingue o Administrador Global do Owner'
);

-- Activate the invite as the Global Admin before revoking that authority.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a7090000-0000-4000-8000-000000000004', true);
SELECT public.manage_core_workspace_admin_operation(
  'b7090000-0000-4000-8000-000000000001',
  'activate',
  jsonb_build_object('invite_id', 'c7090000-0000-4000-8000-000000000003', 'token_hash', repeat('3', 64))
);
RESET ROLE;

-- The singleton Global Admin can only be replaced through the documented
-- DBA break-glass procedure. Simulate that authority loss inside this rolled-back
-- test transaction, disabling only the singleton guard for the deletion itself.
ALTER TABLE public.fkt_global_admins
  DISABLE TRIGGER protect_fkt_global_admin_singleton;
DELETE FROM public.fkt_global_admins
WHERE user_id = 'a7090000-0000-4000-8000-000000000004';
ALTER TABLE public.fkt_global_admins
  ENABLE TRIGGER protect_fkt_global_admin_singleton;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a7090000-0000-4000-8000-000000000007', true);
SELECT public.manage_core_workspace_admin_operation(
  'b7090000-0000-4000-8000-000000000001',
  'accept',
  jsonb_build_object(
    'token_hash', repeat('3', 64),
    'actor_email', 'audit-revoked-invitee@example.test'
  )
);
RESET ROLE;

SELECT is(
  (SELECT status FROM public.workspace_invites
   WHERE id = 'c7090000-0000-4000-8000-000000000003'),
  'revoked',
  'Um convite de Administrador Global perde validade quando o emissor perde autoridade'
);

SELECT is(
  (SELECT count(*)::integer FROM public.workspace_members
   WHERE workspace_id = 'b7090000-0000-4000-8000-000000000001'
     AND user_id = 'a7090000-0000-4000-8000-000000000007'),
  0,
  'Um convite emitido por Administrador Global entretanto revogado não cria membership'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM private.fkt_workspace_admin_operation_audit
    WHERE actor_user_id = 'a7090000-0000-4000-8000-000000000007'
      AND target_id = 'c7090000-0000-4000-8000-000000000003'
      AND operation = 'revoke_invite_issuer_authority_lost'
      AND actor_authority = 'invitee'
  ),
  'A invalidação por perda de autoridade fica registada na auditoria'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a7090000-0000-4000-8000-000000000001', true);
SELECT public.manage_core_workspace_admin_operation(
  'b7090000-0000-4000-8000-000000000001',
  'set_invite_role',
  jsonb_build_object('invite_id', 'c7090000-0000-4000-8000-000000000002', 'role', 'viewer')
);
RESET ROLE;

SELECT is(
  (SELECT role FROM public.workspace_invites
   WHERE id = 'c7090000-0000-4000-8000-000000000002'),
  'viewer',
  'A alteração do papel do convite é transaccional'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a7090000-0000-4000-8000-000000000001', true);
SELECT public.manage_core_workspace_admin_operation(
  'b7090000-0000-4000-8000-000000000001',
  'set_member_role',
  jsonb_build_object('member_user_id', 'a7090000-0000-4000-8000-000000000003', 'role', 'viewer')
);
RESET ROLE;

SELECT is(
  (SELECT role FROM public.workspace_members
   WHERE workspace_id = 'b7090000-0000-4000-8000-000000000001'
     AND user_id = 'a7090000-0000-4000-8000-000000000003'),
  'viewer',
  'A alteração do papel do membro é transaccional'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a7090000-0000-4000-8000-000000000001', true);
SELECT public.manage_core_workspace_admin_operation(
  'b7090000-0000-4000-8000-000000000001',
  'remove_member',
  jsonb_build_object('member_user_id', 'a7090000-0000-4000-8000-000000000003')
);
RESET ROLE;

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM public.workspace_members
    WHERE workspace_id = 'b7090000-0000-4000-8000-000000000001'
      AND user_id = 'a7090000-0000-4000-8000-000000000003'
  ),
  'A remoção do membro é efectuada'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM private.fkt_workspace_admin_operation_audit
    WHERE actor_user_id = 'a7090000-0000-4000-8000-000000000001'
      AND target_type = 'workspace_member'
      AND target_id = 'a7090000-0000-4000-8000-000000000003'
      AND operation = 'remove_member'
      AND old_data->>'role' = 'viewer'
      AND new_data IS NULL
  ),
  'A remoção regista os dados anteriores e o actor'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a7090000-0000-4000-8000-000000000002', true);
SELECT public.manage_core_workspace_admin_operation(
  'b7090000-0000-4000-8000-000000000001',
  'accept',
  jsonb_build_object('token_hash', repeat('f', 64), 'actor_email', 'audit-invitee@example.test')
);
RESET ROLE;

SELECT is(
  (SELECT status FROM public.workspace_invites
   WHERE id = 'c7090000-0000-4000-8000-000000000001'),
  'accepted',
  'A aceitação actualiza o convite'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM private.fkt_workspace_admin_operation_audit
    WHERE actor_user_id = 'a7090000-0000-4000-8000-000000000002'
      AND target_type = 'workspace_member'
      AND actor_authority = 'invitee'
      AND operation = 'accept_invite_membership_created'
  )
  AND EXISTS (
    SELECT 1 FROM private.fkt_workspace_admin_operation_audit
    WHERE actor_user_id = 'a7090000-0000-4000-8000-000000000002'
      AND target_type = 'workspace_invite'
      AND actor_authority = 'invitee'
      AND operation = 'accept'
  ),
  'A aceitação audita atomicamente a membership e o convite'
);

SELECT throws_ok(
  $q$UPDATE private.fkt_workspace_admin_operation_audit
     SET operation = 'tampered'
     WHERE id = (SELECT id FROM private.fkt_workspace_admin_operation_audit LIMIT 1)$q$,
  '42501',
  'O registo de auditoria é append-only',
  'A auditoria não permite alterações retroactivas'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a7090000-0000-4000-8000-000000000001', true);
SELECT throws_ok(
  $q$SELECT public.manage_core_workspace_admin_operation(
    'b7090000-0000-4000-8000-000000000002',
    'revoke',
    jsonb_build_object('invite_id', 'c7090000-0000-4000-8000-000000000004')
  )$q$,
  '42501',
  'Só o titular ou o Administrador Global pode gerir membros e convites',
  'O Owner de um workspace não pode revogar convites de outro workspace'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a7090000-0000-4000-8000-000000000001', true);
SELECT throws_ok(
  $q$SELECT public.manage_core_workspace_admin_operation(
    'b7090000-0000-4000-8000-000000000001',
    'set_member_role',
    jsonb_build_object('member_user_id', 'a7090000-0000-4000-8000-000000000006', 'role', 'viewer')
  )$q$,
  'P0002',
  'Membro não encontrado ou com papel não editável',
  'O Owner não pode alterar o papel de um membro pertencente a outro workspace'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a7090000-0000-4000-8000-000000000003', true);
SELECT throws_ok(
  $q$SELECT public.manage_core_workspace_admin_operation(
    'b7090000-0000-4000-8000-000000000001',
    'revoke',
    jsonb_build_object('invite_id', 'c7090000-0000-4000-8000-000000000002')
  )$q$,
  '42501',
  'Só o titular ou o Administrador Global pode gerir membros e convites',
  'Um membro comum não pode executar operações administrativas'
);
RESET ROLE;



SELECT throws_ok(
  $q$TRUNCATE TABLE private.fkt_workspace_admin_operation_audit$q$,
  '42501',
  'O registo de auditoria é append-only',
  'Nem o proprietário da tabela pode truncar a auditoria através de SQL normal'
);

SELECT * FROM finish();
ROLLBACK;

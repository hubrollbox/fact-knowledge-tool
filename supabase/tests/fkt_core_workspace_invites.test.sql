CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id, aud, role, email, email_confirmed_at, created_at, updated_at)
VALUES
  ('a6090000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'invite-owner@example.test', now(), now(), now()),
  ('a6090000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'invite-accept@example.test', now(), now(), now()),
  ('a6090000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'invite-other@example.test', now(), now(), now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id, user_id, modulo, name)
VALUES (
  'b6090000-0000-4000-8000-000000000001',
  'a6090000-0000-4000-8000-000000000001',
  'core',
  'Workspace invite transaction tests'
);

INSERT INTO public.workspace_invites
  (id, workspace_id, invited_email, role, invited_by, status, token_hash, expires_at)
VALUES
  ('c6090000-0000-4000-8000-000000000001', 'b6090000-0000-4000-8000-000000000001',
   'invite-accept@example.test', 'editor', 'a6090000-0000-4000-8000-000000000001',
   'pending', repeat('a', 64), now() + interval '1 day'),
  ('c6090000-0000-4000-8000-000000000002', 'b6090000-0000-4000-8000-000000000001',
   'invite-other@example.test', 'viewer', 'a6090000-0000-4000-8000-000000000001',
   'pending', repeat('b', 64), now() + interval '1 day'),
  ('c6090000-0000-4000-8000-000000000003', 'b6090000-0000-4000-8000-000000000001',
   'expired-other@example.test', 'viewer', 'a6090000-0000-4000-8000-000000000001',
   'pending', repeat('c', 64), now() - interval '1 minute'),
  ('c6090000-0000-4000-8000-000000000004', 'b6090000-0000-4000-8000-000000000001',
   'revoked-other@example.test', 'viewer', 'a6090000-0000-4000-8000-000000000001',
   'revoked', repeat('d', 64), now() + interval '1 day'),
  ('c6090000-0000-4000-8000-000000000005', 'b6090000-0000-4000-8000-000000000001',
   'invite-owner@example.test', 'viewer', 'a6090000-0000-4000-8000-000000000001',
   'pending', repeat('e', 64), now() + interval '1 day');

INSERT INTO auth.users (id, aud, role, email, email_confirmed_at, created_at, updated_at)
VALUES ('a6090000-0000-4000-8000-000000000004', 'authenticated', 'authenticated',
        'invite-member@example.test', now(), now(), now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspace_members (workspace_id, user_id, role)
VALUES ('b6090000-0000-4000-8000-000000000001',
        'a6090000-0000-4000-8000-000000000004', 'editor');

SELECT plan(21);

SELECT ok(
  to_regclass('public.workspace_invites') IS NOT NULL,
  'A tabela de convites Core existe'
);

SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.workspace_invites'::regclass),
  'RLS está activa na tabela de convites'
);

SELECT ok(
  NOT has_table_privilege('authenticated', 'public.workspace_invites', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'public.workspace_invites', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public.workspace_invites', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public.workspace_invites', 'DELETE')
  AND NOT has_table_privilege('anon', 'public.workspace_invites', 'SELECT'),
  'Clientes anon/authenticated não acedem directamente aos convites'
);

SELECT ok(
  has_table_privilege('service_role', 'public.workspace_invites', 'SELECT')
  AND has_table_privilege('service_role', 'public.workspace_invites', 'INSERT')
  AND has_table_privilege('service_role', 'public.workspace_invites', 'UPDATE'),
  'A gestão dos convites está reservada ao servidor'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public'
      AND indexname = 'workspace_invites_one_open_email_idx'
      AND indexdef LIKE '%pending_delivery%'
      AND indexdef LIKE '%pending%'
  ),
  'Só pode existir um convite pendente por email e workspace'
);

SELECT ok(
  has_function_privilege(
    'service_role',
    'public.accept_core_workspace_invite(text,uuid,text)',
    'EXECUTE'
  ),
  'A função transaccional de aceitação está disponível ao servidor'
);

SELECT ok(
  NOT has_function_privilege(
    'authenticated',
    'public.accept_core_workspace_invite(text,uuid,text)',
    'EXECUTE'
  )
  AND NOT has_function_privilege(
    'anon',
    'public.accept_core_workspace_invite(text,uuid,text)',
    'EXECUTE'
  ),
  'A função de aceitação não pode ser chamada directamente por clientes'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.workspace_invites'::regclass
      AND conname = 'workspace_invites_pending_token'
  ),
  'Um convite pendente exige hash de token'
);

SELECT is(
  public.accept_core_workspace_invite(
    repeat('a', 64),
    'a6090000-0000-4000-8000-000000000002',
    'invite-accept@example.test'
  ),
  'b6090000-0000-4000-8000-000000000001'::uuid,
  'Um convite válido cria a associação e devolve o workspace'
);

SELECT is(
  (SELECT role FROM public.workspace_members
   WHERE workspace_id = 'b6090000-0000-4000-8000-000000000001'
     AND user_id = 'a6090000-0000-4000-8000-000000000002'),
  'editor',
  'A aceitação atribui exactamente o papel indicado no convite'
);

SELECT is(
  public.accept_core_workspace_invite(
    repeat('a', 64),
    'a6090000-0000-4000-8000-000000000002',
    'invite-accept@example.test'
  ),
  'b6090000-0000-4000-8000-000000000001'::uuid,
  'A repetição pelo mesmo utilizador é idempotente'
);

SELECT throws_ok(
  $q$SELECT public.accept_core_workspace_invite(
    repeat('a', 64),
    'a6090000-0000-4000-8000-000000000003',
    'invite-other@example.test'
  )$q$,
  'P0002',
  'Este convite já não está disponível',
  'Outro utilizador não pode reutilizar um convite aceite'
);

SELECT throws_ok(
  $q$SELECT public.accept_core_workspace_invite(
    repeat('b', 64),
    'a6090000-0000-4000-8000-000000000003',
    'wrong-email@example.test'
  )$q$,
  '42501',
  'A sessão iniciada não corresponde ao email convidado',
  'Um email diferente do destinatário não pode aceitar o convite'
);

SELECT is(
  public.accept_core_workspace_invite(
    repeat('c', 64),
    'a6090000-0000-4000-8000-000000000003',
    'expired-other@example.test'
  ),
  NULL::uuid,
  'Um convite expirado não cria uma associação'
);

SELECT is(
  (SELECT status FROM public.workspace_invites
   WHERE id = 'c6090000-0000-4000-8000-000000000003'),
  'expired',
  'A tentativa de aceitação marca o convite expirado'
);

SELECT throws_ok(
  $q$SELECT public.accept_core_workspace_invite(
    repeat('d', 64),
    'a6090000-0000-4000-8000-000000000003',
    'revoked-other@example.test'
  )$q$,
  'P0002',
  'Este convite já não está disponível',
  'Um convite revogado não pode ser aceite'
);

SELECT throws_ok(
  $q$SELECT public.accept_core_workspace_invite(
    repeat('e', 64),
    'a6090000-0000-4000-8000-000000000001',
    'invite-owner@example.test'
  )$q$,
  '42501',
  'Esta conta já tem um papel incompatível com a aceitação de um convite',
  'Uma conta que já é Owner não pode ser rebaixada por aceitação de convite'
);

SELECT ok(
  public.workspace_member_email_exists(
    'b6090000-0000-4000-8000-000000000001',
    'invite-member@example.test'
  ),
  'A verificação de email detecta membros existentes'
);

SELECT is(
  public.remove_core_workspace_member(
    'b6090000-0000-4000-8000-000000000001',
    'a6090000-0000-4000-8000-000000000004'
  ),
  'a6090000-0000-4000-8000-000000000004'::uuid,
  'O servidor remove um membro Editor/Viewer'
);

SELECT ok(
  NOT public.workspace_member_email_exists(
    'b6090000-0000-4000-8000-000000000001',
    'invite-member@example.test'
  ),
  'O email deixa de constar como membro após remoção'
);

SELECT throws_ok(
  $q$SELECT public.remove_core_workspace_member(
    'b6090000-0000-4000-8000-000000000001',
    'a6090000-0000-4000-8000-000000000001'
  )$q$,
  '42501',
  'O titular do workspace não pode ser removido',
  'O Owner não pode ser removido da equipa'
);

SELECT * FROM finish();
ROLLBACK;

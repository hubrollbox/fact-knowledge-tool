-- Rejected accounts must not bypass the Edge Function account gate by calling
-- the authenticated workspace administration RPC directly.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

INSERT INTO auth.users (id, aud, role, email, email_confirmed_at, created_at, updated_at)
VALUES
  ('a6180000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'rejected-owner@example.test', now(), now(), now()),
  ('a6180000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'rejected-invitee@example.test', now(), now(), now());

UPDATE public.fkt_account_approvals
SET status = 'rejected', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Fixture de teste: conta rejeitada'
WHERE user_id IN (
  'a6180000-0000-4000-8000-000000000001',
  'a6180000-0000-4000-8000-000000000002'
);

INSERT INTO public.workspaces (id, user_id, modulo, name)
VALUES (
  'b6180000-0000-4000-8000-000000000001',
  'a6180000-0000-4000-8000-000000000001',
  'core',
  'Rejected account RPC guard'
);

INSERT INTO public.workspace_invites
  (id, workspace_id, invited_email, role, invited_by, status, token_hash, expires_at)
VALUES
  ('c6180000-0000-4000-8000-000000000001',
   'b6180000-0000-4000-8000-000000000001',
   'revoke-target@example.test', 'viewer', 'a6180000-0000-4000-8000-000000000001',
   'pending', repeat('a', 64), now() + interval '1 day'),
  ('c6180000-0000-4000-8000-000000000002',
   'b6180000-0000-4000-8000-000000000001',
   'rejected-invitee@example.test', 'editor', 'a6180000-0000-4000-8000-000000000001',
   'pending', repeat('b', 64), now() + interval '1 day');

SELECT plan(4);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a6180000-0000-4000-8000-000000000001', true);

SELECT ok(
  NOT private.fkt_account_is_approved(),
  'A conta rejeitada não passa o gate de elegibilidade'
);

SELECT throws_ok(
  $q$SELECT public.manage_core_workspace_admin_operation(
    'b6180000-0000-4000-8000-000000000001',
    'revoke',
    jsonb_build_object('invite_id', 'c6180000-0000-4000-8000-000000000001')
  )$q$,
  '42501',
  NULL,
  'Um Owner rejeitado não pode revogar convites através de chamada RPC directa'
);

RESET ROLE;
SELECT is(
  (SELECT status FROM public.workspace_invites
   WHERE id = 'c6180000-0000-4000-8000-000000000001'),
  'pending',
  'A tentativa bloqueada não altera o convite'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a6180000-0000-4000-8000-000000000002', true);

SELECT throws_ok(
  $q$SELECT public.manage_core_workspace_admin_operation(
    'b6180000-0000-4000-8000-000000000001',
    'accept',
    jsonb_build_object(
      'token_hash', repeat('b', 64),
      'actor_email', 'rejected-invitee@example.test'
    )
  )$q$,
  '42501',
  NULL,
  'Uma conta rejeitada não pode aceitar convites através de chamada RPC directa'
);

SELECT * FROM finish();
ROLLBACK;

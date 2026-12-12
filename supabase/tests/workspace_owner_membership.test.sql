-- Workspace owners must be selectable for per-work professional profiles and approver assignments.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(3);

INSERT INTO auth.users (id,aud,role,email,created_at,updated_at)
VALUES
 ('a2400000-0000-4000-8000-000000000001','authenticated','authenticated','owner-membership@example.test',now(),now()),
 ('a2400000-0000-4000-8000-000000000002','authenticated','authenticated','new-owner-membership@example.test',now(),now());
-- Test fixtures are approved explicitly; the dedicated approval test covers pending accounts.
UPDATE public.fkt_account_approvals
SET status = 'approved', reviewed_at = clock_timestamp(), reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste'
WHERE status = 'pending'
  AND user_id IN (SELECT id FROM auth.users WHERE email LIKE '%@example.test');

INSERT INTO public.workspaces (id,user_id,modulo,name)
VALUES ('b2400000-0000-4000-8000-000000000001','a2400000-0000-4000-8000-000000000001','obras','Owner membership trigger test');

SELECT is(
  (SELECT role FROM public.workspace_members
   WHERE workspace_id='b2400000-0000-4000-8000-000000000001'
     AND user_id='a2400000-0000-4000-8000-000000000001'),
  'owner',
  'Creating a workspace automatically registers its owner as an owner member'
);

SELECT throws_ok(
  $q$DELETE FROM public.workspace_members
    WHERE workspace_id='b2400000-0000-4000-8000-000000000001'
      AND user_id='a2400000-0000-4000-8000-000000000001'$q$,
  'P0001',
  'A membership Owner só pode terminar com a transferência ou eliminação do workspace',
  'The current owner membership cannot be deleted independently'
);

UPDATE public.workspaces
SET user_id='a2400000-0000-4000-8000-000000000002'
WHERE id='b2400000-0000-4000-8000-000000000001';

SELECT ok(
  (SELECT role='viewer' FROM public.workspace_members
   WHERE workspace_id='b2400000-0000-4000-8000-000000000001'
     AND user_id='a2400000-0000-4000-8000-000000000001')
  AND
  (SELECT role='owner' FROM public.workspace_members
   WHERE workspace_id='b2400000-0000-4000-8000-000000000001'
     AND user_id='a2400000-0000-4000-8000-000000000002'),
  'Ownership transfer demotes the previous owner and registers the new owner'
);

SELECT * FROM finish();
ROLLBACK;

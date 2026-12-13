-- Regression coverage for Vet's final RLS boundary:
-- 1) a legacy workspace_members.role='admin' must not grant access;
-- 2) an inactive Vet entitlement must deny an otherwise valid Owner.
-- All fixtures are local-test-only and rolled back.

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;

INSERT INTO auth.users (id, aud, role, email, created_at, updated_at)
VALUES
  ('a5761000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'vet-legacy-owner@example.test', now(), now()),
  ('a5761000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'vet-legacy-admin@example.test', now(), now());

UPDATE public.fkt_account_approvals
SET status = 'approved',
    reviewed_at = clock_timestamp(),
    reviewed_by = user_id,
    review_note = 'Aprovação da fixture de teste Vet'
WHERE status = 'pending'
  AND user_id IN (
    'a5761000-0000-4000-8000-000000000001',
    'a5761000-0000-4000-8000-000000000002'
  );

INSERT INTO public.workspaces (id, user_id, modulo, name)
VALUES (
  'b5761000-0000-4000-8000-000000000001',
  'a5761000-0000-4000-8000-000000000001',
  'canil',
  'Vet legacy admin RLS regression'
);

INSERT INTO public.workspace_modules (workspace_id, module_slug, is_active)
VALUES (
  'b5761000-0000-4000-8000-000000000001',
  'canil',
  true
);

INSERT INTO public.canil_animais (id, workspace_id, nome, sexo)
VALUES (
  'c5761000-0000-4000-8000-000000000001',
  'b5761000-0000-4000-8000-000000000001',
  'Animal de teste Vet',
  'femea'
);

-- Simulate a pre-migration legacy membership without weakening the
-- production schema: this happens only inside this rolled-back test transaction.
ALTER TABLE public.workspace_members
  DROP CONSTRAINT workspace_members_role_check;
ALTER TABLE public.workspace_members
  DISABLE TRIGGER enforce_workspace_member_role_model;

INSERT INTO public.workspace_members (workspace_id, user_id, role)
VALUES (
  'b5761000-0000-4000-8000-000000000001',
  'a5761000-0000-4000-8000-000000000002',
  'admin'
);

ALTER TABLE public.workspace_members
  ADD CONSTRAINT workspace_members_role_check
  CHECK (role IN ('owner', 'editor', 'viewer')) NOT VALID;
ALTER TABLE public.workspace_members
  ENABLE TRIGGER enforce_workspace_member_role_model;

SELECT plan(2);

SET LOCAL ROLE authenticated;

SELECT extensions.lives_ok($test$
DO $$
DECLARE
  _count integer;
BEGIN
  PERFORM set_config('request.jwt.claim.sub',
    'a5761000-0000-4000-8000-000000000002', true);

  SELECT count(*) INTO _count
  FROM public.canil_animais
  WHERE id = 'c5761000-0000-4000-8000-000000000001';
  IF _count <> 0 THEN
    RAISE EXCEPTION 'Legacy admin membership unexpectedly grants Vet SELECT';
  END IF;

  UPDATE public.canil_animais
  SET nome = 'Alteração indevida por admin legado'
  WHERE id = 'c5761000-0000-4000-8000-000000000001';
  GET DIAGNOSTICS _count = ROW_COUNT;
  IF _count <> 0 THEN
    RAISE EXCEPTION 'Legacy admin membership unexpectedly grants Vet UPDATE';
  END IF;

  DELETE FROM public.canil_animais
  WHERE id = 'c5761000-0000-4000-8000-000000000001';
  GET DIAGNOSTICS _count = ROW_COUNT;
  IF _count <> 0 THEN
    RAISE EXCEPTION 'Legacy admin membership unexpectedly grants Vet DELETE';
  END IF;

  BEGIN
    INSERT INTO public.canil_animais (workspace_id, nome, sexo)
    VALUES ('b5761000-0000-4000-8000-000000000001',
            'Inserção indevida por admin legado', 'macho');
    RAISE EXCEPTION 'Legacy admin membership unexpectedly grants Vet INSERT';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END;
$$
$test$, 'a legacy workspace admin membership grants no Vet table access');

-- The real Owner is authorised by Core role, but the restrictive module gate
-- must still deny access when the Vet entitlement is inactive.
RESET ROLE;
UPDATE public.workspace_modules
SET is_active = false
WHERE workspace_id = 'b5761000-0000-4000-8000-000000000001'
  AND module_slug = 'canil';
SET LOCAL ROLE authenticated;

SELECT extensions.lives_ok($test$
DO $$
DECLARE
  _count integer;
BEGIN
  PERFORM set_config('request.jwt.claim.sub',
    'a5761000-0000-4000-8000-000000000001', true);

  SELECT count(*) INTO _count
  FROM public.canil_animais
  WHERE id = 'c5761000-0000-4000-8000-000000000001';
  IF _count <> 0 THEN
    RAISE EXCEPTION 'Owner can read Vet data while Vet entitlement is inactive';
  END IF;

  UPDATE public.canil_animais
  SET nome = 'Alteração com Vet inactivo'
  WHERE id = 'c5761000-0000-4000-8000-000000000001';
  GET DIAGNOSTICS _count = ROW_COUNT;
  IF _count <> 0 THEN
    RAISE EXCEPTION 'Owner can update Vet data while Vet entitlement is inactive';
  END IF;

  DELETE FROM public.canil_animais
  WHERE id = 'c5761000-0000-4000-8000-000000000001';
  GET DIAGNOSTICS _count = ROW_COUNT;
  IF _count <> 0 THEN
    RAISE EXCEPTION 'Owner can delete Vet data while Vet entitlement is inactive';
  END IF;

  BEGIN
    INSERT INTO public.canil_animais (workspace_id, nome, sexo)
    VALUES ('b5761000-0000-4000-8000-000000000001',
            'Inserção com Vet inactivo', 'macho');
    RAISE EXCEPTION 'Owner can insert Vet data while Vet entitlement is inactive';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END;
$$
$test$, 'an inactive Vet entitlement denies table access even to the workspace Owner');

SELECT * FROM finish();
ROLLBACK;

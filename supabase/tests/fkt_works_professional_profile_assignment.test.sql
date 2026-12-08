-- Regression coverage for self-assignment of privileged Works profiles.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(4);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.obras_perfis_profissionais'::regclass
      AND tgname = 'prevent_self_works_professional_profile_assignment'
      AND NOT tgisinternal
  ),
  'Professional profile assignments are guarded by a database trigger'
);

SELECT ok(
  position('NEW.user_id = auth.uid()' IN pg_get_functiondef(
    'private.prevent_self_works_professional_profile_assignment()'::regprocedure
  )) > 0,
  'The trigger rejects assigning a professional profile to the current user'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'obras_perfis_profissionais'
      AND policyname = 'obras_perfis_profissionais_insert'
      AND with_check LIKE '%user_id <>%'
      AND with_check LIKE '%assigned_by%'
  ),
  'INSERT policy independently prevents self-assignment'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'obras_perfis_profissionais'
      AND policyname = 'obras_perfis_profissionais_update'
      AND with_check LIKE '%user_id <>%'
      AND with_check LIKE '%assigned_by%'
  ),
  'UPDATE policy independently prevents self-assignment'
);

SELECT * FROM finish();
ROLLBACK;

-- Regression coverage for privileged Works professional-profile management.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(5);

SELECT ok(
  position('private.workspace_is_owner(_ws)' IN pg_get_functiondef(
    'private.obras_can_manage_professional_profiles(uuid)'::regprocedure
  )) > 0
  AND position('private.is_fkt_global_admin()' IN pg_get_functiondef(
    'private.obras_can_manage_professional_profiles(uuid)'::regprocedure
  )) > 0,
  'Only workspace owners and global admins pass the profile-management guard'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'obras_perfis_profissionais'
      AND policyname = 'obras_perfis_profissionais_insert'
      AND with_check LIKE '%obras_can_manage_professional_profiles%'
  ),
  'INSERT requires the owner/global-admin guard'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'obras_perfis_profissionais'
      AND policyname = 'obras_perfis_profissionais_update'
      AND qual LIKE '%obras_can_manage_professional_profiles%'
      AND with_check LIKE '%obras_can_manage_professional_profiles%'
  ),
  'UPDATE requires the owner/global-admin guard'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'obras_perfis_profissionais'
      AND policyname = 'obras_perfis_profissionais_delete'
      AND qual LIKE '%obras_can_manage_professional_profiles%'
  ),
  'DELETE requires the owner/global-admin guard'
);

SELECT ok(
  has_function_privilege(
    'authenticated',
    'private.obras_can_manage_professional_profiles(uuid)',
    'EXECUTE'
  )
  AND position('private.workspace_is_owner(_ws)' IN pg_get_functiondef(
    'private.obras_can_manage_professional_profiles(uuid)'::regprocedure
  )) > 0
  AND position('private.is_fkt_global_admin()' IN pg_get_functiondef(
    'private.obras_can_manage_professional_profiles(uuid)'::regprocedure
  )) > 0,
  'Authenticated execution is limited to the boolean RLS guard required by profile policies'
);

SELECT * FROM finish();
ROLLBACK;

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

SELECT plan(16);

SELECT ok(EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'core_entities'
    AND policyname = 'fkt_account_access_gate' AND permissive = 'RESTRICTIVE'
    AND roles @> ARRAY['authenticated']::name[]
    AND qual ILIKE '%fkt_account_is_approved()%'
    AND with_check ILIKE '%fkt_account_is_approved()%'
), 'core_entities exige elegibilidade da conta');

SELECT ok(EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'core_entities'
    AND policyname = 'core_trial_access_gate' AND permissive = 'RESTRICTIVE'
    AND roles @> ARRAY['authenticated']::name[]
    AND qual ILIKE '%workspace_core_access_allowed(workspace_id)%'
    AND with_check ILIKE '%workspace_core_access_allowed(workspace_id)%'
), 'core_entities aplica expiração do Core');

SELECT ok(EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'core_projects'
    AND policyname = 'fkt_account_access_gate' AND permissive = 'RESTRICTIVE'
    AND roles @> ARRAY['authenticated']::name[]
    AND qual ILIKE '%fkt_account_is_approved()%'
    AND with_check ILIKE '%fkt_account_is_approved()%'
), 'core_projects exige elegibilidade da conta');

SELECT ok(EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'core_projects'
    AND policyname = 'core_trial_access_gate' AND permissive = 'RESTRICTIVE'
    AND roles @> ARRAY['authenticated']::name[]
    AND qual ILIKE '%workspace_core_access_allowed(workspace_id)%'
    AND with_check ILIKE '%workspace_core_access_allowed(workspace_id)%'
), 'core_projects aplica expiração do Core');

SELECT ok(EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'core_project_entities'
    AND policyname = 'fkt_account_access_gate' AND permissive = 'RESTRICTIVE'
    AND roles @> ARRAY['authenticated']::name[]
    AND qual ILIKE '%fkt_account_is_approved()%'
    AND with_check ILIKE '%fkt_account_is_approved()%'
), 'core_project_entities exige elegibilidade da conta');

SELECT ok(EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'core_project_entities'
    AND policyname = 'core_trial_access_gate' AND permissive = 'RESTRICTIVE'
    AND roles @> ARRAY['authenticated']::name[]
    AND qual ILIKE '%workspace_core_access_allowed(workspace_id)%'
    AND with_check ILIKE '%workspace_core_access_allowed(workspace_id)%'
), 'core_project_entities aplica expiração do Core');

SELECT ok(EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'core_subjects'
    AND policyname = 'fkt_account_access_gate' AND permissive = 'RESTRICTIVE'
    AND roles @> ARRAY['authenticated']::name[]
    AND qual ILIKE '%fkt_account_is_approved()%'
    AND with_check ILIKE '%fkt_account_is_approved()%'
), 'core_subjects exige elegibilidade da conta');

SELECT ok(EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'core_subjects'
    AND policyname = 'core_trial_access_gate' AND permissive = 'RESTRICTIVE'
    AND roles @> ARRAY['authenticated']::name[]
    AND qual ILIKE '%workspace_core_access_allowed(workspace_id)%'
    AND with_check ILIKE '%workspace_core_access_allowed(workspace_id)%'
), 'core_subjects aplica expiração do Core');

SELECT ok(EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'core_subject_entities'
    AND policyname = 'fkt_account_access_gate' AND permissive = 'RESTRICTIVE'
    AND roles @> ARRAY['authenticated']::name[]
    AND qual ILIKE '%fkt_account_is_approved()%'
    AND with_check ILIKE '%fkt_account_is_approved()%'
), 'core_subject_entities exige elegibilidade da conta');

SELECT ok(EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'core_subject_entities'
    AND policyname = 'core_trial_access_gate' AND permissive = 'RESTRICTIVE'
    AND roles @> ARRAY['authenticated']::name[]
    AND qual ILIKE '%workspace_core_access_allowed(workspace_id)%'
    AND with_check ILIKE '%workspace_core_access_allowed(workspace_id)%'
), 'core_subject_entities aplica expiração do Core');

SELECT ok(EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'core_subject_projects'
    AND policyname = 'fkt_account_access_gate' AND permissive = 'RESTRICTIVE'
    AND roles @> ARRAY['authenticated']::name[]
    AND qual ILIKE '%fkt_account_is_approved()%'
    AND with_check ILIKE '%fkt_account_is_approved()%'
), 'core_subject_projects exige elegibilidade da conta');

SELECT ok(EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'core_subject_projects'
    AND policyname = 'core_trial_access_gate' AND permissive = 'RESTRICTIVE'
    AND roles @> ARRAY['authenticated']::name[]
    AND qual ILIKE '%workspace_core_access_allowed(workspace_id)%'
    AND with_check ILIKE '%workspace_core_access_allowed(workspace_id)%'
), 'core_subject_projects aplica expiração do Core');

SELECT ok(EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'core_subject_tasks'
    AND policyname = 'fkt_account_access_gate' AND permissive = 'RESTRICTIVE'
    AND roles @> ARRAY['authenticated']::name[]
    AND qual ILIKE '%fkt_account_is_approved()%'
    AND with_check ILIKE '%fkt_account_is_approved()%'
), 'core_subject_tasks exige elegibilidade da conta');

SELECT ok(EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'core_subject_tasks'
    AND policyname = 'core_trial_access_gate' AND permissive = 'RESTRICTIVE'
    AND roles @> ARRAY['authenticated']::name[]
    AND qual ILIKE '%workspace_core_access_allowed(workspace_id)%'
    AND with_check ILIKE '%workspace_core_access_allowed(workspace_id)%'
), 'core_subject_tasks aplica expiração do Core');

SELECT ok(EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'core_tasks'
    AND policyname = 'fkt_account_access_gate' AND permissive = 'RESTRICTIVE'
    AND roles @> ARRAY['authenticated']::name[]
    AND qual ILIKE '%fkt_account_is_approved()%'
    AND with_check ILIKE '%fkt_account_is_approved()%'
), 'core_tasks exige elegibilidade da conta');

SELECT ok(EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'core_tasks'
    AND policyname = 'core_trial_access_gate' AND permissive = 'RESTRICTIVE'
    AND roles @> ARRAY['authenticated']::name[]
    AND qual ILIKE '%workspace_core_access_allowed(workspace_id)%'
    AND with_check ILIKE '%workspace_core_access_allowed(workspace_id)%'
), 'core_tasks aplica expiração do Core');

SELECT * FROM finish();
ROLLBACK;

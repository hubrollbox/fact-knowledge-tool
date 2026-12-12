-- Regression checks for workspace-scoped Countdown access.
-- Run after applying migrations with: supabase test db

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(1);

SELECT extensions.lives_ok($test$ DO $$
DECLARE
  _policy record;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'countdown_events'
      AND column_name = 'workspace_id'
      AND is_nullable = 'NO'
  ) THEN
    RAISE EXCEPTION 'countdown_events.workspace_id must be NOT NULL';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'countdown_events'
      AND column_name = 'user_id'
  ) THEN
    RAISE EXCEPTION 'Legacy countdown_events.user_id must be removed';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.countdown_events'::regclass
      AND conname = 'countdown_events_workspace_id_fkey'
      AND contype = 'f'
  ) THEN
    RAISE EXCEPTION 'Countdown workspace foreign key is missing';
  END IF;

  FOR _policy IN
    SELECT policyname, cmd, qual, with_check
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'countdown_events'
      AND policyname <> 'fkt_account_approval_gate'
  LOOP
    IF _policy.policyname NOT IN (
      'countdown_events_select_workspace',
      'countdown_events_insert_workspace',
      'countdown_events_update_workspace',
      'countdown_events_delete_workspace',
      'countdown_events_trial_access_gate'
    ) THEN
      RAISE EXCEPTION 'Unexpected Countdown policy remains: %', _policy.policyname;
    END IF;
  END LOOP;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'countdown_events'
      AND policyname = 'countdown_events_select_workspace'
      AND cmd = 'SELECT'
      AND qual LIKE '%workspace_can_read%'
  ) THEN
    RAISE EXCEPTION 'Workspace member SELECT policy is missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'countdown_events'
      AND policyname = 'countdown_events_insert_workspace'
      AND cmd = 'INSERT'
      AND with_check LIKE '%workspace_can_write%'
  ) THEN
    RAISE EXCEPTION 'Workspace writer INSERT policy is missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'countdown_events'
      AND policyname = 'countdown_events_update_workspace'
      AND cmd = 'UPDATE'
      AND qual LIKE '%workspace_can_write%'
      AND with_check LIKE '%workspace_can_write%'
  ) THEN
    RAISE EXCEPTION 'Workspace writer UPDATE policy must include USING and WITH CHECK';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'countdown_events'
      AND policyname = 'countdown_events_delete_workspace'
      AND cmd = 'DELETE'
      AND qual LIKE '%workspace_can_write%'
  ) THEN
    RAISE EXCEPTION 'Workspace writer DELETE policy is missing';
  END IF;

  IF has_table_privilege('anon', 'public.countdown_events', 'SELECT')
    OR has_table_privilege('anon', 'public.countdown_events', 'INSERT')
    OR has_table_privilege('anon', 'public.countdown_events', 'UPDATE')
    OR has_table_privilege('anon', 'public.countdown_events', 'DELETE') THEN
    RAISE EXCEPTION 'anon retains direct privileges on countdown_events';
  END IF;

  IF NOT has_table_privilege('authenticated', 'public.countdown_events', 'SELECT')
    OR NOT has_table_privilege('authenticated', 'public.countdown_events', 'INSERT')
    OR NOT has_table_privilege('authenticated', 'public.countdown_events', 'UPDATE')
    OR NOT has_table_privilege('authenticated', 'public.countdown_events', 'DELETE') THEN
    RAISE EXCEPTION 'authenticated is missing required Countdown privileges';
  END IF;
END;
$$ $test$, 'Countdown is workspace-scoped with least-privilege RLS and grants');

SELECT * FROM finish();
ROLLBACK;

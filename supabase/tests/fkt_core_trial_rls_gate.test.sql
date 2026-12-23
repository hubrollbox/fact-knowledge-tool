-- Regression checks for server-side FKT Core inactivity enforcement.
-- The gate must be RESTRICTIVE so permissive workspace/account policies
-- cannot grant access after the Core trial expires.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(10);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'core_tasks'
      AND policyname = 'core_tasks_activity_access_gate'
      AND cmd = 'ALL' AND permissive = 'RESTRICTIVE'
  ),
  'Core Planner has a restrictive all-operations activity gate'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'core_tasks'
      AND policyname = 'core_tasks_activity_access_gate'
      AND qual LIKE '%workspace_core_access_allowed%'
      AND with_check LIKE '%workspace_core_access_allowed%'
  ),
  'Core Planner gate checks both reads/deletes and writes'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'countdown_events'
      AND policyname = 'countdown_events_core_access_gate'
      AND cmd = 'ALL' AND permissive = 'RESTRICTIVE'
  ),
  'Countdown has a restrictive all-operations activity gate'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'countdown_events'
      AND policyname = 'countdown_events_core_access_gate'
      AND qual LIKE '%workspace_core_access_allowed%'
      AND with_check LIKE '%workspace_core_access_allowed%'
  ),
  'Countdown gate checks both reads/deletes and writes'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'core_tasks'
      AND policyname = 'core_tasks_select_workspace'
      AND cmd = 'SELECT' AND qual LIKE '%workspace_can_read%'
  ),
  'Existing Core Planner workspace isolation remains in place'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'core_tasks'
      AND policyname = 'core_tasks_insert_workspace'
      AND cmd = 'INSERT' AND with_check LIKE '%workspace_can_write%'
  ),
  'Existing Core Planner write permissions remain in place'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'countdown_events'
      AND policyname = 'countdown_events_select_workspace'
      AND cmd = 'SELECT' AND qual LIKE '%workspace_can_read%'
  ),
  'Existing Countdown workspace isolation remains in place'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'countdown_events'
      AND policyname = 'countdown_events_insert_workspace'
      AND cmd = 'INSERT' AND with_check LIKE '%workspace_can_write%'
  ),
  'Existing Countdown write permissions remain in place'
);

SELECT ok(
  has_function_privilege(
    'authenticated',
    'private.workspace_core_access_allowed(uuid)',
    'EXECUTE'
  ),
  'Authenticated role can evaluate the Core access helper in RLS'
);

SELECT ok(
  NOT has_function_privilege(
    'anon',
    'private.workspace_core_access_allowed(uuid)',
    'EXECUTE'
  ),
  'Anonymous role cannot execute the Core access helper'
);

SELECT * FROM finish();
ROLLBACK;

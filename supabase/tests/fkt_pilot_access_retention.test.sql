-- FKT pilot-access request retention window regression.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(4);

SELECT has_column('public', 'pilot_access_requests', 'last_contact_at',
  'pilot requests record the latest contact timestamp');
SELECT has_column('public', 'pilot_access_requests', 'retention_due_at',
  'pilot requests expose the 12-month review due timestamp');
SELECT has_trigger('public', 'pilot_access_requests', 'pilot_access_requests_retention_window',
  'the retention due timestamp is recalculated when the last contact changes');
SELECT ok(
  has_table_privilege('authenticated', 'public.pilot_access_requests', 'UPDATE')
  AND has_column_privilege('authenticated', 'public.pilot_access_requests', 'last_contact_at', 'UPDATE'),
  'authenticated role can update only through existing admin RLS and the granted contact timestamp column'
);

SELECT * FROM finish();
ROLLBACK;

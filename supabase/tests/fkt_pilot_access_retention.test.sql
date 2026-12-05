-- FKT pilot-access request retention window regression.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(6);

SELECT has_column('public', 'pilot_access_requests', 'last_contact_at',
  'pilot requests record the latest contact timestamp');
SELECT has_column('public', 'pilot_access_requests', 'retention_due_at',
  'pilot requests expose the 12-month review due timestamp');
SELECT has_trigger('public', 'pilot_access_requests', 'pilot_access_requests_retention_window',
  'the retention due timestamp is recalculated when the last contact changes');
SELECT ok(
  has_column_privilege('authenticated', 'public.pilot_access_requests', 'last_contact_at', 'UPDATE'),
  'authenticated role has the explicit contact-timestamp column grant; existing admin RLS remains the row-level gate'
);

INSERT INTO public.pilot_access_requests (
  id, name, email, role_company, status, created_at, privacy_consent,
  privacy_consent_at
) VALUES (
  '00000000-0000-4000-8000-000000000552',
  'Retention Test', 'retention-test@example.pt', 'Test', 'new',
  '2025-01-15 12:00:00+00', true, '2025-01-15 12:00:00+00'
);

SELECT ok(
  (SELECT last_contact_at = created_at
      AND retention_due_at = last_contact_at + interval '12 months'
   FROM public.pilot_access_requests
   WHERE id = '00000000-0000-4000-8000-000000000552'),
  'initial request date starts the 12-month review window'
);

UPDATE public.pilot_access_requests
SET last_contact_at = '2025-02-20 12:00:00+00'
WHERE id = '00000000-0000-4000-8000-000000000552';

SELECT ok(
  (SELECT retention_due_at = last_contact_at + interval '12 months'
      AND last_contact_at = '2025-02-20 12:00:00+00'
   FROM public.pilot_access_requests
   WHERE id = '00000000-0000-4000-8000-000000000552'),
  'recording a later contact restarts the 12-month review window'
);

SELECT * FROM finish();
ROLLBACK;

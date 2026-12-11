-- FKT pilot-access request automatic retention regression.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(10);

SELECT has_column('public', 'pilot_access_requests', 'last_contact_at',
  'pilot requests record the latest contact timestamp');
SELECT has_column('public', 'pilot_access_requests', 'retention_due_at',
  'pilot requests expose the 12-month retention due timestamp');
SELECT has_trigger('public', 'pilot_access_requests', 'pilot_access_requests_retention_window',
  'the retention due timestamp is recalculated when the last contact changes');
SELECT ok(
  has_column_privilege('authenticated', 'public.pilot_access_requests', 'last_contact_at', 'UPDATE'),
  'authenticated role has the explicit contact-timestamp column grant; existing admin RLS remains the row-level gate'
);

INSERT INTO public.pilot_access_requests (
  id, name, email, role_company, status, created_at, privacy_consent, privacy_consent_at
) VALUES (
  '00000000-0000-4000-8000-000000000552',
  'Retention Test', 'retention-test@example.pt', 'Test', 'new',
  '2025-01-15 12:00:00+00', true, '2025-01-15 12:00:00+00'
);
SELECT ok(
  (SELECT last_contact_at = created_at
      AND retention_due_at = last_contact_at + interval '12 months'
   FROM public.pilot_access_requests WHERE id = '00000000-0000-4000-8000-000000000552'),
  'initial request date starts the 12-month retention window'
);

UPDATE public.pilot_access_requests
SET last_contact_at = '2025-02-20 12:00:00+00'
WHERE id = '00000000-0000-4000-8000-000000000552';
SELECT ok(
  (SELECT retention_due_at = last_contact_at + interval '12 months'
      AND last_contact_at = '2025-02-20 12:00:00+00'
   FROM public.pilot_access_requests WHERE id = '00000000-0000-4000-8000-000000000552'),
  'recording a later contact restarts the 12-month retention window'
);

INSERT INTO public.pilot_access_requests (
  id, name, email, role_company, status, created_at, privacy_consent, privacy_consent_at
) VALUES
('00000000-0000-4000-8000-000000000553','Expired Retention Test','expired-retention-test@example.pt','Test','closed',
 now() - interval '14 months',true,now() - interval '14 months'),
('00000000-0000-4000-8000-000000000554','Current Retention Test','current-retention-test@example.pt','Test','new',
 now() - interval '2 months',true,now() - interval '2 months');

SELECT ok(private.eliminar_pedidos_piloto_expirados() >= 1,
  'cleanup reports at least the expired fixture as deleted');
SELECT is(
  (SELECT count(*)::integer FROM public.pilot_access_requests WHERE id = '00000000-0000-4000-8000-000000000553'),
  0, 'expired request is deleted');
SELECT is(
  (SELECT count(*)::integer FROM public.pilot_access_requests WHERE id = '00000000-0000-4000-8000-000000000554'),
  1, 'request inside the 12-month window is preserved');
SELECT ok(
  EXISTS (SELECT 1 FROM private.pilot_access_retention_runs
          WHERE ran_at >= now() - interval '5 minutes' AND deleted_count >= 1),
  'execution log stores the run time and aggregate count');
SELECT ok(
  EXISTS (SELECT 1 FROM cron.job
          WHERE jobname = 'fkt-pilot-access-retention-daily' AND active = true),
  'daily retention cleanup is scheduled and active');

SELECT * FROM finish();
ROLLBACK;

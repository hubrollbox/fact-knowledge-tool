-- FKT Security: reduce direct client-role privileges in public schema.
-- Preserve the two verified anonymous flows: published FAQ reads and pilot requests.
-- RLS policies remain the row-level authorization boundary.
BEGIN;

-- Remove anonymous table/view access first; restore only the explicitly public flows.
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM anon;
GRANT SELECT ON TABLE public.fkt_support_faq TO anon;
GRANT INSERT ON TABLE public.pilot_access_requests TO anon;

-- Anonymous clients do not need direct sequence access.
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM anon;

-- Client roles must not be able to truncate tables, create foreign-key references,
-- or create triggers. Keep normal authenticated DML and any column-level grants.
REVOKE TRUNCATE, REFERENCES, TRIGGER
  ON ALL TABLES IN SCHEMA public
  FROM anon, authenticated;

-- Prevent the postgres migration role's defaults from reintroducing excess grants.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLES FROM authenticated;

COMMIT;

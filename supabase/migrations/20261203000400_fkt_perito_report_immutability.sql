-- FKT Perito phase 3: issued report versions are immutable.
-- Retention is deliberate: issued evidence must not disappear through edits or cascades.
BEGIN;

CREATE OR REPLACE FUNCTION public.perito_guard_issued_report_version()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF OLD.status = 'issued' THEN
    RAISE EXCEPTION 'Issued Perito report versions are immutable'
      USING ERRCODE = '55000';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.perito_guard_issued_report_version() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER perito_report_versions_immutable_issued
BEFORE UPDATE OR DELETE ON public.perito_report_versions
FOR EACH ROW
EXECUTE FUNCTION public.perito_guard_issued_report_version();

COMMENT ON FUNCTION public.perito_guard_issued_report_version()
IS 'Prevents updates and deletion of issued Perito report versions; retention requires a controlled archival policy.';

COMMIT;

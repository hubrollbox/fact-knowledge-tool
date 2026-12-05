-- Track the 12-month review window for public pilot-access requests.
-- This migration does not delete or anonymise records automatically.
ALTER TABLE public.pilot_access_requests
  ADD COLUMN last_contact_at timestamptz,
  ADD COLUMN retention_due_at timestamptz;

UPDATE public.pilot_access_requests
SET last_contact_at = created_at,
    retention_due_at = created_at + interval '12 months';

ALTER TABLE public.pilot_access_requests
  ALTER COLUMN last_contact_at SET DEFAULT now(),
  ALTER COLUMN last_contact_at SET NOT NULL,
  ALTER COLUMN retention_due_at SET NOT NULL;

CREATE OR REPLACE FUNCTION private.set_pilot_access_request_retention_window()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.last_contact_at := COALESCE(NEW.last_contact_at, NEW.created_at, now());
  END IF;

  NEW.retention_due_at := NEW.last_contact_at + interval '12 months';
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.set_pilot_access_request_retention_window() FROM PUBLIC;

CREATE TRIGGER pilot_access_requests_retention_window
BEFORE INSERT OR UPDATE OF last_contact_at
ON public.pilot_access_requests
FOR EACH ROW
EXECUTE FUNCTION private.set_pilot_access_request_retention_window();

GRANT UPDATE (last_contact_at) ON public.pilot_access_requests TO authenticated;

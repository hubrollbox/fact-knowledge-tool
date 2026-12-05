-- Store an immutable, versioned record of explicit acceptance during account registration.
-- Candidate migration only: do not apply to production without separate authorisation.
BEGIN;

CREATE TABLE IF NOT EXISTS public.user_terms_acceptances (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  terms_version text NOT NULL,
  accepted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (user_id, terms_version),
  CONSTRAINT user_terms_acceptances_version_check
    CHECK (terms_version ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}-v[0-9]+$')
);

ALTER TABLE public.user_terms_acceptances ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.user_terms_acceptances FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.user_terms_acceptances TO authenticated;

DROP POLICY IF EXISTS user_terms_acceptances_select_own ON public.user_terms_acceptances;
CREATE POLICY user_terms_acceptances_select_own
  ON public.user_terms_acceptances
  FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.capture_signup_terms_acceptance()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _version text;
BEGIN
  -- Only the application's public registration flow sets this marker.
  -- Administrative invitations and service-created accounts are not treated
  -- as end-user acceptance events.
  IF COALESCE(NEW.raw_user_meta_data ->> 'fkt_signup_flow', 'false') <> 'true' THEN
    RETURN NEW;
  END IF;

  _version := NEW.raw_user_meta_data ->> 'terms_version';

  IF COALESCE(NEW.raw_user_meta_data ->> 'terms_accepted', 'false') <> 'true'
     OR _version IS DISTINCT FROM '2026-12-05-v1' THEN
    RAISE EXCEPTION 'Explicit acceptance of the current FKT Terms is required'
      USING ERRCODE = '23514';
  END IF;

  INSERT INTO public.user_terms_acceptances (user_id, terms_version)
  VALUES (NEW.id, _version)
  ON CONFLICT (user_id, terms_version) DO NOTHING;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.capture_signup_terms_acceptance() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS capture_signup_terms_acceptance ON auth.users;
CREATE TRIGGER capture_signup_terms_acceptance
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.capture_signup_terms_acceptance();

COMMENT ON TABLE public.user_terms_acceptances IS
  'Immutable audit record of the FKT Terms version explicitly accepted during account registration.';

COMMIT;

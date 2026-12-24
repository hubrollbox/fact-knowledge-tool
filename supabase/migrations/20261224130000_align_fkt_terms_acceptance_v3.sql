-- Align signup and explicit acceptance with the currently published Terms v3.
-- The previous migration changed the public version label but left the RPCs
-- validating the previous version, which caused every acceptance to be rejected.
BEGIN;

CREATE OR REPLACE FUNCTION public.capture_signup_terms_acceptance()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _version text;
BEGIN
  IF COALESCE(NEW.raw_user_meta_data ->> 'fkt_signup_flow', 'false') <> 'true' THEN
    RETURN NEW;
  END IF;

  _version := NEW.raw_user_meta_data ->> 'terms_version';

  IF COALESCE(NEW.raw_user_meta_data ->> 'terms_accepted', 'false') <> 'true'
     OR _version IS DISTINCT FROM '2026-12-22-v3' THEN
    RAISE EXCEPTION 'Explicit acceptance of the current FKT Terms is required'
      USING ERRCODE = '23514';
  END IF;

  INSERT INTO public.user_terms_acceptances (user_id, terms_version)
  VALUES (NEW.id, _version)
  ON CONFLICT (user_id, terms_version) DO NOTHING;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.accept_current_terms(_terms_version text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _user_id uuid := auth.uid();
BEGIN
  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000';
  END IF;
  IF _terms_version IS DISTINCT FROM '2026-12-22-v3' THEN
    RAISE EXCEPTION 'The submitted terms version is not current' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.user_terms_acceptances (user_id, terms_version)
  VALUES (_user_id, _terms_version)
  ON CONFLICT (user_id, terms_version) DO NOTHING;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fkt_has_accepted_current_terms(_terms_version text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.user_terms_acceptances a
    WHERE a.user_id = auth.uid()
      AND a.terms_version = _terms_version
      AND _terms_version = '2026-12-22-v3'
  );
$function$;

REVOKE ALL ON FUNCTION public.capture_signup_terms_acceptance() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.accept_current_terms(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fkt_has_accepted_current_terms(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_current_terms(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_has_accepted_current_terms(text) TO authenticated;

COMMIT;

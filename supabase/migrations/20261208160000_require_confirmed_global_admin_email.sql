-- Require a confirmed Supabase Auth email for every Global Admin identity.
-- The precondition also makes a fresh migration replay fail closed if the
-- legacy email-only bootstrap selected an unconfirmed account.
BEGIN;

DO $precondition$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.fkt_global_admins ga
    JOIN auth.users u ON u.id = ga.user_id
    WHERE u.email_confirmed_at IS NULL
  ) THEN
    RAISE EXCEPTION
      'Existe um Administrador Global sem email confirmado; reconciliação DBA necessária antes de continuar';
  END IF;
END;
$precondition$;

CREATE OR REPLACE FUNCTION private.enforce_fkt_global_admin_email_confirmation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _email_confirmed_at timestamptz;
BEGIN
  SELECT u.email_confirmed_at
    INTO _email_confirmed_at
  FROM auth.users u
  WHERE u.id = NEW.user_id;

  IF _email_confirmed_at IS NULL THEN
    RAISE EXCEPTION 'A conta tem de ter email confirmado para ser Administrador Global'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.enforce_fkt_global_admin_email_confirmation()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_fkt_global_admin_email_confirmation
  ON public.fkt_global_admins;

CREATE TRIGGER enforce_fkt_global_admin_email_confirmation
BEFORE INSERT OR UPDATE OF user_id ON public.fkt_global_admins
FOR EACH ROW
EXECUTE FUNCTION private.enforce_fkt_global_admin_email_confirmation();

COMMIT;

-- Block rejected/suspended accounts from mutating workspace memberships or invitations,
-- including direct calls to the authenticated SECURITY DEFINER RPC.
BEGIN;

CREATE OR REPLACE FUNCTION private.enforce_fkt_account_eligibility_for_workspace_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  -- Trusted database/service operations without an end-user JWT remain possible.
  -- Any authenticated caller must pass the same account eligibility gate as the API.
  IF auth.uid() IS NOT NULL AND NOT private.fkt_account_is_approved() THEN
    RAISE EXCEPTION 'A conta não está autorizada a gerir workspaces ou convites'
      USING ERRCODE = '42501';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.enforce_fkt_account_eligibility_for_workspace_mutation()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS fkt_account_eligibility_workspace_members
  ON public.workspace_members;
CREATE TRIGGER fkt_account_eligibility_workspace_members
BEFORE INSERT OR UPDATE OR DELETE ON public.workspace_members
FOR EACH ROW
EXECUTE FUNCTION private.enforce_fkt_account_eligibility_for_workspace_mutation();

DROP TRIGGER IF EXISTS fkt_account_eligibility_workspace_invites
  ON public.workspace_invites;
CREATE TRIGGER fkt_account_eligibility_workspace_invites
BEFORE INSERT OR UPDATE OR DELETE ON public.workspace_invites
FOR EACH ROW
EXECUTE FUNCTION private.enforce_fkt_account_eligibility_for_workspace_mutation();

COMMIT;

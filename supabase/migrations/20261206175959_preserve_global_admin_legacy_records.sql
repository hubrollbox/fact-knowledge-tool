-- Preserve legacy Global Administrator workspace records across the
-- immediately following 20261206180000 migration.
--
-- That migration archives and DELETEs Global Admin memberships, and DELETEs
-- their workspace preferences. These narrowly scoped BEFORE DELETE guards
-- preserve the original rows in place without rewriting the historical
-- migration or requiring restoration from a lossy archive.
BEGIN;

CREATE OR REPLACE FUNCTION private.preserve_global_admin_legacy_workspace_records()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.fkt_global_admins ga
    WHERE ga.user_id = OLD.user_id
  ) THEN
    RETURN NULL;
  END IF;

  RETURN OLD;
END;
$function$;

REVOKE ALL ON FUNCTION private.preserve_global_admin_legacy_workspace_records()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS preserve_global_admin_workspace_membership ON public.workspace_members;
CREATE TRIGGER preserve_global_admin_workspace_membership
BEFORE DELETE ON public.workspace_members
FOR EACH ROW
EXECUTE FUNCTION private.preserve_global_admin_legacy_workspace_records();

DROP TRIGGER IF EXISTS preserve_global_admin_workspace_preferences ON public.user_workspace_preferences;
CREATE TRIGGER preserve_global_admin_workspace_preferences
BEFORE DELETE ON public.user_workspace_preferences
FOR EACH ROW
EXECUTE FUNCTION private.preserve_global_admin_legacy_workspace_records();

COMMIT;

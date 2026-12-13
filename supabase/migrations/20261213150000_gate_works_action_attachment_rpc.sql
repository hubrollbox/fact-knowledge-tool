-- Defence in depth for the service-role Works action-attachment RPC.
-- The Edge Function checks entitlement before uploading; this trigger repeats
-- approval, workspace role and module activation inside the database transaction.
BEGIN;

CREATE OR REPLACE FUNCTION private.works_assert_active_attachment_write(_workspace_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND private.fkt_account_is_approved()
    AND private.workspace_module_is_active(_workspace_id, 'obras')
    AND (
      EXISTS (
        SELECT 1 FROM public.workspaces w
        WHERE w.id = _workspace_id AND w.user_id = (SELECT auth.uid())
      )
      OR EXISTS (
        SELECT 1 FROM public.workspace_members wm
        WHERE wm.workspace_id = _workspace_id
          AND wm.user_id = (SELECT auth.uid())
          AND wm.role IN ('owner', 'editor')
      )
      OR EXISTS (
        SELECT 1 FROM public.fkt_global_admins ga
        WHERE ga.user_id = (SELECT auth.uid())
      )
    );
$function$;

REVOKE ALL ON FUNCTION private.works_assert_active_attachment_write(uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.works_assert_active_attachment_write(uuid)
  TO service_role;

CREATE OR REPLACE FUNCTION private.works_guard_action_attachment_entitlement()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT private.works_assert_active_attachment_write(NEW.workspace_id) THEN
    RAISE EXCEPTION 'A conta, as permissões ou a activação do módulo Works não permitem anexar ficheiros'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.works_guard_action_attachment_entitlement()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS works_action_attachment_entitlement_guard
  ON public.obras_acoes_anexos;
CREATE TRIGGER works_action_attachment_entitlement_guard
  BEFORE INSERT ON public.obras_acoes_anexos
  FOR EACH ROW
  EXECUTE FUNCTION private.works_guard_action_attachment_entitlement();

COMMIT;

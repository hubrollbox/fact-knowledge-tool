BEGIN;

CREATE OR REPLACE FUNCTION public.fkt_finance_list_capabilities(_workspace_id uuid)
RETURNS TABLE(user_id uuid, capability text, note text, granted_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $function$
  SELECT fc.user_id,fc.capability,fc.note,fc.granted_at
  FROM private.finance_member_capabilities fc
  WHERE fc.workspace_id=_workspace_id
    AND fc.revoked_at IS NULL
    AND private.finance_has_capability(_workspace_id,'manage_settings')
  ORDER BY fc.user_id,fc.capability;
$function$;
REVOKE ALL ON FUNCTION public.fkt_finance_list_capabilities(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fkt_finance_list_capabilities(uuid) TO authenticated;

COMMIT;

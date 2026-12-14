-- Read-only administrative history for module activation requests.
BEGIN;

CREATE OR REPLACE FUNCTION public.fkt_global_admin_module_activation_history()
RETURNS TABLE (
  request_id uuid,
  workspace_id uuid,
  workspace_name text,
  owner_email text,
  module_slug text,
  requested_by_email text,
  request_note text,
  status text,
  created_at timestamptz,
  reviewed_by_email text,
  reviewed_at timestamptz,
  review_note text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT private.is_fkt_global_admin() THEN
    RAISE EXCEPTION 'Acesso reservado ao Administrador Global'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    r.id, r.workspace_id, w.name, owner_user.email::text,
    r.module_slug, requester.email::text, r.request_note, r.status,
    r.created_at, reviewer.email::text, r.reviewed_at, r.review_note
  FROM public.workspace_module_activation_requests r
  JOIN public.workspaces w ON w.id = r.workspace_id
  LEFT JOIN auth.users owner_user ON owner_user.id = w.user_id
  LEFT JOIN auth.users requester ON requester.id = r.requested_by
  LEFT JOIN auth.users reviewer ON reviewer.id = r.reviewed_by
  WHERE r.status IN ('approved', 'rejected')
  ORDER BY r.reviewed_at DESC NULLS LAST, r.created_at DESC
  LIMIT 200;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_global_admin_module_activation_history() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_global_admin_module_activation_history() TO authenticated;

COMMIT;

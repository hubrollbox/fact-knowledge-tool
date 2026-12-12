-- Let workspace members see their own module activation requests.
BEGIN;

CREATE OR REPLACE FUNCTION public.fkt_workspace_module_activation_requests(_workspace_id uuid)
RETURNS TABLE (
  request_id uuid,
  module_slug text,
  status text,
  request_note text,
  review_note text,
  created_at timestamptz,
  reviewed_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT private.workspace_can_read(_workspace_id) THEN
    RAISE EXCEPTION 'Acesso ao workspace negado' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT r.id, r.module_slug, r.status, r.request_note, r.review_note, r.created_at, r.reviewed_at
  FROM public.workspace_module_activation_requests r
  WHERE r.workspace_id = _workspace_id
  ORDER BY r.created_at DESC;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_workspace_module_activation_requests(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_workspace_module_activation_requests(uuid) TO authenticated;

COMMIT;

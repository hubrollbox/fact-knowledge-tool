-- Preflight authorization for Inspect evidence uploads.
-- The Edge Function calls this RPC before consuming multipart bytes.

CREATE OR REPLACE FUNCTION public.inspect_can_upload_record_evidence(
  _record_kind text,
  _record_id uuid
) RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path=''
AS $function$
  SELECT COALESCE(
    auth.uid() IS NOT NULL
    AND private.inspect_can_access_record_evidence(_record_kind,_record_id),
    false
  );
$function$;

REVOKE ALL ON FUNCTION public.inspect_can_upload_record_evidence(text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_can_upload_record_evidence(text,uuid) TO authenticated;

COMMENT ON FUNCTION public.inspect_can_upload_record_evidence(text,uuid) IS
  'Preflight server-side authorization for Inspect evidence uploads; called before the Edge Function reads multipart file bytes.';

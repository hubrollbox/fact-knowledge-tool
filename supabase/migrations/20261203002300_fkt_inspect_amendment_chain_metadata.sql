-- FKT Inspect: expose amendment-chain metadata without exposing snapshots.
-- Local/CI only. Do not apply remotely without explicit approval.

CREATE OR REPLACE FUNCTION private.inspect_get_audit_submission_chain_metadata(_audit_id uuid)
RETURNS TABLE (
  submission_id uuid,
  audit_id uuid,
  submission_number integer,
  submission_kind text,
  previous_submission_id uuid,
  amendment_reason text,
  snapshot_schema_version integer,
  submitted_at timestamptz,
  submitted_by uuid,
  created_at timestamptz,
  audit_status text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL
    OR NOT private.inspect_is_audit_workspace_manager(_audit_id) THEN
    RAISE EXCEPTION 'Sem permissão para consultar os metadados desta cadeia'
      USING ERRCODE='42501';
  END IF;

  RETURN QUERY
  SELECT s.id,s.audit_id,s.submission_number,s.submission_kind,
         s.previous_submission_id,s.amendment_reason,s.snapshot_schema_version,
         s.submitted_at,s.submitted_by,s.created_at,a.status
  FROM public.inspect_audit_submissions s
  JOIN public.inspect_audits a ON a.id=s.audit_id
  WHERE s.audit_id=_audit_id
  ORDER BY s.submission_number;
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_get_audit_submission_chain_metadata(uuid)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.inspect_get_audit_submission_chain_metadata(uuid)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.inspect_get_audit_submission_chain_metadata(_audit_id uuid)
RETURNS TABLE (
  submission_id uuid,
  audit_id uuid,
  submission_number integer,
  submission_kind text,
  previous_submission_id uuid,
  amendment_reason text,
  snapshot_schema_version integer,
  submitted_at timestamptz,
  submitted_by uuid,
  created_at timestamptz,
  audit_status text
)
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT * FROM private.inspect_get_audit_submission_chain_metadata(_audit_id);
$function$;

REVOKE ALL ON FUNCTION public.inspect_get_audit_submission_chain_metadata(uuid)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_get_audit_submission_chain_metadata(uuid)
  TO authenticated;

COMMENT ON FUNCTION public.inspect_get_audit_submission_chain_metadata(uuid) IS
  'Devolve a cadeia de submissões, predecessor e motivos a owner/admin, sem expor snapshots nem hashes.';

-- FKT Inspect: separate snapshot access from manager metadata access.
-- Owners/admins manage the organisation but do not gain access to operational
-- snapshot contents unless they hold an active audit assignment.
-- Local/CI only. Do not apply remotely without explicit approval.

DROP POLICY IF EXISTS inspect_audit_submissions_select_internal
  ON public.inspect_audit_submissions;

CREATE POLICY inspect_audit_submissions_select_assigned
  ON public.inspect_audit_submissions FOR SELECT TO authenticated
  USING (
    private.inspect_has_active_audit_assignment(
      audit_id,ARRAY['auditor','reviewer','observer']
    )
  );

CREATE OR REPLACE FUNCTION private.inspect_get_audit_submission_metadata(_audit_id uuid)
RETURNS TABLE (
  submission_id uuid,
  audit_id uuid,
  submission_number integer,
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
    RAISE EXCEPTION 'Sem permissão para consultar os metadados desta submissão'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT s.id,s.audit_id,s.submission_number,s.snapshot_schema_version,
         s.submitted_at,s.submitted_by,s.created_at,a.status
  FROM public.inspect_audit_submissions s
  JOIN public.inspect_audits a ON a.id=s.audit_id
  WHERE s.audit_id=_audit_id;
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_get_audit_submission_metadata(uuid)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.inspect_get_audit_submission_metadata(uuid)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.inspect_get_audit_submission_metadata(_audit_id uuid)
RETURNS TABLE (
  submission_id uuid,
  audit_id uuid,
  submission_number integer,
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
  SELECT * FROM private.inspect_get_audit_submission_metadata(_audit_id);
$function$;

REVOKE ALL ON FUNCTION public.inspect_get_audit_submission_metadata(uuid)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_get_audit_submission_metadata(uuid)
  TO authenticated;

COMMENT ON FUNCTION public.inspect_get_audit_submission_metadata(uuid) IS
  'Devolve apenas metadados e estado da submissão a owner/admin da organização; nunca devolve snapshot ou hash.';

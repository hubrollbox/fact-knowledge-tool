-- FKT Inspect: rejected FKT accounts must not bypass the account gate via the Owner path.
BEGIN;

CREATE OR REPLACE FUNCTION private.inspect_get_audit_submission_report_payload(
  _submission_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _submission public.inspect_audit_submissions%ROWTYPE;
  _audit_status text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501';
  END IF;

  SELECT s.* INTO _submission
  FROM public.inspect_audit_submissions s
  WHERE s.id=_submission_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Submissão inexistente' USING ERRCODE='P0002';
  END IF;
  SELECT a.status INTO _audit_status
  FROM public.inspect_audits a
  WHERE a.id=_submission.audit_id;
  IF private.fkt_account_is_approved() IS NOT TRUE
    OR (
      private.inspect_is_audit_workspace_manager(_submission.audit_id) IS NOT TRUE
      AND private.inspect_has_active_audit_assignment(
        _submission.audit_id,ARRAY['auditor','reviewer','observer']
      ) IS NOT TRUE
    ) THEN
    RAISE EXCEPTION 'Sem permissão para gerar relatório desta submissão'
      USING ERRCODE='42501';
  END IF;
  IF _audit_status NOT IN ('submitted','closed') THEN
    RAISE EXCEPTION 'Só é possível gerar relatório de auditoria submetida ou fechada'
      USING ERRCODE='check_violation';
  END IF;
  IF encode(extensions.digest(convert_to(_submission.snapshot::text,'UTF8'),'sha256'),'hex')
    IS DISTINCT FROM _submission.snapshot_hash THEN
    RAISE EXCEPTION 'O hash do snapshot não corresponde ao conteúdo persistido'
      USING ERRCODE='integrity_constraint_violation';
  END IF;

  RETURN jsonb_build_object(
    'submission_id',_submission.id,
    'audit_id',_submission.audit_id,
    'inspect_organisation_id',_submission.inspect_organisation_id,
    'establishment_id',_submission.establishment_id,
    'submission_number',_submission.submission_number,
    'submission_kind',_submission.submission_kind,
    'previous_submission_id',_submission.previous_submission_id,
    'amendment_reason',_submission.amendment_reason,
    'snapshot_schema_version',_submission.snapshot_schema_version,
    'snapshot_hash',_submission.snapshot_hash,
    'submitted_at',_submission.submitted_at,
    'submitted_by',_submission.submitted_by,
    'snapshot',_submission.snapshot
  );
END;
$function$;

COMMIT;

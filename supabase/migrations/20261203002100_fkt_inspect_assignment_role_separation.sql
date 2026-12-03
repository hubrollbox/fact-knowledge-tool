-- FKT Inspect: preserve separation of duties after audit execution starts.
-- A member may have one assignment role per audit. Changing that role after
-- execution begins could turn the original auditor into the reviewer.
-- Local/CI only; do not apply remotely without explicit approval.

CREATE OR REPLACE FUNCTION private.inspect_guard_audit_assignment_role_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
DECLARE
  _audit_status text;
BEGIN
  IF NEW.assignment_role IS DISTINCT FROM OLD.assignment_role THEN
    SELECT a.status
      INTO _audit_status
    FROM public.inspect_audits a
    WHERE a.id = OLD.audit_id
      AND a.inspect_organisation_id = OLD.inspect_organisation_id
    FOR UPDATE;

    IF _audit_status IS DISTINCT FROM 'draft' THEN
      RAISE EXCEPTION 'A função da atribuição não pode ser alterada depois do início da auditoria'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_guard_audit_assignment_role_change()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS inspect_audit_assignment_role_change_guard
  ON public.inspect_audit_assignments;

CREATE TRIGGER inspect_audit_assignment_role_change_guard
  BEFORE UPDATE OF assignment_role
  ON public.inspect_audit_assignments
  FOR EACH ROW
  EXECUTE FUNCTION private.inspect_guard_audit_assignment_role_change();

COMMENT ON FUNCTION private.inspect_guard_audit_assignment_role_change() IS
  'Impede converter auditor em reviewer ou alterar qualquer função depois de a auditoria sair de draft, preservando a segregação de funções.';

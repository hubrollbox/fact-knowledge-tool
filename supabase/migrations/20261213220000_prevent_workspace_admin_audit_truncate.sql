BEGIN;

-- UPDATE/DELETE are blocked by the row trigger created with the audit table.
-- TRUNCATE does not fire row-level triggers, so protect it separately.
DROP TRIGGER IF EXISTS fkt_workspace_admin_audit_no_truncate
  ON private.fkt_workspace_admin_operation_audit;

CREATE TRIGGER fkt_workspace_admin_audit_no_truncate
BEFORE TRUNCATE ON private.fkt_workspace_admin_operation_audit
FOR EACH STATEMENT
EXECUTE FUNCTION private.prevent_workspace_admin_audit_mutation();

COMMIT;

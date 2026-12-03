-- FKT Inspect: normalize privileged helper search_path settings.
-- All application relations and helper calls are schema-qualified in these
-- definitions. Keep the path empty to prevent object shadowing.
-- Repository/CI only; do not apply remotely without explicit approval.

ALTER FUNCTION private.inspect_can_manage_establishment_membership(
  uuid, uuid, uuid, text, text
) SET search_path = '';

ALTER FUNCTION private.inspect_can_read_establishment_history(
  uuid, uuid
) SET search_path = '';

ALTER FUNCTION private.inspect_has_active_establishment_role(
  uuid, uuid, text[]
) SET search_path = '';

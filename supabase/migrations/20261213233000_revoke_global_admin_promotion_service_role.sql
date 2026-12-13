-- Keep the single Global Administrator identity outside all application roles.
-- Recovery remains an explicit DBA-only break-glass procedure.
REVOKE ALL ON FUNCTION public.fkt_global_admin_add(text, text)
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.fkt_global_admin_remove(text, text)
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION private.fkt_global_admin_add(text, text)
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION private.fkt_global_admin_remove(text, text)
  FROM PUBLIC, anon, authenticated, service_role;

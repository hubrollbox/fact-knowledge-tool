-- Scheduled pg_cron is now the sole generator of legal deadline alerts.
-- The old authenticated SECURITY DEFINER RPC is no longer needed by the UI.
REVOKE ALL ON FUNCTION public.sincronizar_alertas_prazos_juridicos() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sincronizar_alertas_prazos_juridicos() TO postgres, service_role;

BEGIN;

-- Keep source identity and audit metadata immutable to authenticated clients.
-- Managers may only change whether a registered source is active.
REVOKE ALL PRIVILEGES ON TABLE public.fleet_sources FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.fleet_sources TO authenticated;
GRANT INSERT (workspace_id,provider,source_label,report_type,notes)
  ON public.fleet_sources TO authenticated;
GRANT UPDATE (status) ON public.fleet_sources TO authenticated;

COMMIT;

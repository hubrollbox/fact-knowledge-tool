BEGIN;

CREATE TABLE public.fleet_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  provider text NOT NULL CHECK (provider IN ('uber_fleet_portal','bolt_fleet_portal','manual','other')),
  source_label text NOT NULL CHECK (char_length(btrim(source_label)) BETWEEN 1 AND 160),
  report_type text NOT NULL CHECK (char_length(btrim(report_type)) BETWEEN 1 AND 100),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  notes text,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT fleet_sources_id_workspace_unique UNIQUE(id,workspace_id),
  CONSTRAINT fleet_sources_identity_unique UNIQUE(workspace_id,provider,source_label,report_type)
);

CREATE INDEX fleet_sources_workspace_status_idx
  ON public.fleet_sources(workspace_id,status,provider);

CREATE TRIGGER fleet_sources_set_updated_at
  BEFORE UPDATE ON public.fleet_sources
  FOR EACH ROW EXECUTE FUNCTION private.fleet_set_updated_at();

ALTER TABLE public.fleet_sources ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.fleet_sources FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.fleet_sources TO authenticated;

CREATE POLICY fleet_sources_select ON public.fleet_sources
  FOR SELECT TO authenticated
  USING (
    private.fleet_has_capability(workspace_id,'view_fleet')
    OR private.fleet_has_capability(workspace_id,'manage_fleet')
  );

CREATE POLICY fleet_sources_insert ON public.fleet_sources
  FOR INSERT TO authenticated
  WITH CHECK (
    private.fleet_has_capability(workspace_id,'manage_fleet')
    AND created_by=(SELECT auth.uid())
  );

CREATE POLICY fleet_sources_update ON public.fleet_sources
  FOR UPDATE TO authenticated
  USING (private.fleet_has_capability(workspace_id,'manage_fleet'))
  WITH CHECK (private.fleet_has_capability(workspace_id,'manage_fleet'));

COMMENT ON TABLE public.fleet_sources IS
  'Registo de fontes e tipos de relatório Fleet por workspace. Não guarda credenciais nem ficheiros originais.';

COMMIT;

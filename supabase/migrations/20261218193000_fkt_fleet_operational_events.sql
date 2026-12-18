BEGIN;

CREATE TABLE public.fleet_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  asset_id uuid NOT NULL,
  event_type text NOT NULL CHECK (event_type IN ('maintenance','breakdown','inspection','refuelling','accident','cleaning','other')),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 180),
  description text,
  occurred_at timestamptz NOT NULL,
  odometer_reading numeric(12,1) CHECK (odometer_reading IS NULL OR odometer_reading >= 0),
  amount numeric(14,2) CHECK (amount IS NULL OR amount >= 0),
  currency char(3) NOT NULL DEFAULT 'EUR' CHECK (currency ~ '^[A-Z]{3}$'),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT fleet_events_id_workspace_unique UNIQUE(id,workspace_id),
  CONSTRAINT fleet_events_asset_workspace_fk
    FOREIGN KEY(asset_id,workspace_id) REFERENCES public.fleet_assets(id,workspace_id) ON DELETE RESTRICT
);

CREATE INDEX fleet_events_workspace_occurred_idx
  ON public.fleet_events(workspace_id,occurred_at DESC);
CREATE INDEX fleet_events_asset_occurred_idx
  ON public.fleet_events(workspace_id,asset_id,occurred_at DESC);

ALTER TABLE public.fleet_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.fleet_events FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON TABLE public.fleet_events TO authenticated;

CREATE POLICY fleet_events_select ON public.fleet_events FOR SELECT TO authenticated
  USING (private.fleet_has_capability(workspace_id,'view_fleet')
    OR private.fleet_has_capability(workspace_id,'manage_fleet'));
CREATE POLICY fleet_events_insert ON public.fleet_events FOR INSERT TO authenticated
  WITH CHECK (private.fleet_has_capability(workspace_id,'manage_fleet')
    AND created_by=(SELECT auth.uid()));

COMMENT ON TABLE public.fleet_events IS
  'Registo cronológico append-only de eventos operacionais associados a activos Fleet; sem edição ou eliminação por clientes autenticados.';

COMMIT;

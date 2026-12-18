BEGIN;

CREATE TABLE public.fleet_maintenance_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  asset_id uuid NOT NULL,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 180),
  due_date date,
  due_odometer numeric(14,2) CHECK (due_odometer IS NULL OR due_odometer >= 0),
  notes text,
  status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','completed','cancelled')),
  completed_at timestamptz,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT fleet_maintenance_plan_asset_workspace_fk
    FOREIGN KEY(asset_id,workspace_id) REFERENCES public.fleet_assets(id,workspace_id) ON DELETE RESTRICT,
  CONSTRAINT fleet_maintenance_plan_due_check CHECK (due_date IS NOT NULL OR due_odometer IS NOT NULL),
  CONSTRAINT fleet_maintenance_plan_completion_check CHECK (
    (status='completed' AND completed_at IS NOT NULL)
    OR (status<>'completed' AND completed_at IS NULL)
  )
);
CREATE INDEX fleet_maintenance_plans_workspace_due_idx
  ON public.fleet_maintenance_plans(workspace_id,due_date,status);
CREATE INDEX fleet_maintenance_plans_asset_idx
  ON public.fleet_maintenance_plans(workspace_id,asset_id,status);

CREATE TRIGGER fleet_maintenance_plans_set_updated_at
  BEFORE UPDATE ON public.fleet_maintenance_plans
  FOR EACH ROW EXECUTE FUNCTION private.fleet_set_updated_at();

ALTER TABLE public.fleet_maintenance_plans ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.fleet_maintenance_plans FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.fleet_maintenance_plans TO authenticated;
GRANT INSERT (workspace_id,asset_id,title,due_date,due_odometer,notes,status)
  ON public.fleet_maintenance_plans TO authenticated;
GRANT UPDATE (status,completed_at,notes)
  ON public.fleet_maintenance_plans TO authenticated;

CREATE POLICY fleet_maintenance_plans_select ON public.fleet_maintenance_plans
  FOR SELECT TO authenticated
  USING (private.fleet_has_capability(workspace_id,'view_fleet')
    OR private.fleet_has_capability(workspace_id,'manage_fleet'));
CREATE POLICY fleet_maintenance_plans_insert ON public.fleet_maintenance_plans
  FOR INSERT TO authenticated
  WITH CHECK (private.fleet_has_capability(workspace_id,'manage_fleet')
    AND created_by=(SELECT auth.uid()));
CREATE POLICY fleet_maintenance_plans_update ON public.fleet_maintenance_plans
  FOR UPDATE TO authenticated
  USING (private.fleet_has_capability(workspace_id,'manage_fleet'))
  WITH CHECK (private.fleet_has_capability(workspace_id,'manage_fleet'));

COMMENT ON TABLE public.fleet_maintenance_plans IS
  'Planeamento de manutenção de activos Fleet por data e/ou leitura de odómetro.';

COMMIT;

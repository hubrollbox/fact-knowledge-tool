BEGIN;

GRANT UPDATE (title,due_date,due_odometer)
  ON public.fleet_maintenance_plans TO authenticated;

DROP POLICY fleet_maintenance_plans_update ON public.fleet_maintenance_plans;
CREATE POLICY fleet_maintenance_plans_update ON public.fleet_maintenance_plans
  FOR UPDATE TO authenticated
  USING (private.fleet_has_capability(workspace_id,'manage_fleet') AND status='planned')
  WITH CHECK (private.fleet_has_capability(workspace_id,'manage_fleet'));

COMMENT ON COLUMN public.fleet_maintenance_plans.due_date IS
  'Data de vencimento prevista; pode ser reprogramada por utilizadores com manage_fleet enquanto o plano estiver planeado.';
COMMENT ON COLUMN public.fleet_maintenance_plans.due_odometer IS
  'Leitura de odómetro prevista; pode ser reprogramada por utilizadores com manage_fleet enquanto o plano estiver planeado.';

COMMIT;

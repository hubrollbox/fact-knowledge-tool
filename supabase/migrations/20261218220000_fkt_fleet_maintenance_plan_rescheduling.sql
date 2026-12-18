BEGIN;

GRANT UPDATE (title,due_date,due_odometer)
  ON public.fleet_maintenance_plans TO authenticated;

COMMENT ON COLUMN public.fleet_maintenance_plans.due_date IS
  'Data de vencimento prevista; pode ser reprogramada por utilizadores com manage_fleet enquanto o plano estiver planeado.';
COMMENT ON COLUMN public.fleet_maintenance_plans.due_odometer IS
  'Leitura de odómetro prevista; pode ser reprogramada por utilizadores com manage_fleet enquanto o plano estiver planeado.';

COMMIT;

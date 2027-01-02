-- Restore the narrowly scoped write privileges required to register and edit
-- technical identifiers on fleet assets. RLS and capability policies remain
-- responsible for workspace isolation and authorization.
GRANT INSERT (vin, serial_number, energy_source, counter_unit)
  ON TABLE public.fleet_assets TO authenticated;

GRANT UPDATE (vin, serial_number, energy_source, counter_unit)
  ON TABLE public.fleet_assets TO authenticated;

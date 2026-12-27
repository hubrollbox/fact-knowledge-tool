BEGIN;

ALTER TABLE public.fleet_assets
  ADD COLUMN vin text,
  ADD COLUMN serial_number text,
  ADD COLUMN energy_source text;

ALTER TABLE public.fleet_assets
  ADD CONSTRAINT fleet_assets_vin_length_check
    CHECK (vin IS NULL OR char_length(btrim(vin)) BETWEEN 1 AND 32),
  ADD CONSTRAINT fleet_assets_serial_number_length_check
    CHECK (serial_number IS NULL OR char_length(btrim(serial_number)) BETWEEN 1 AND 100),
  ADD CONSTRAINT fleet_assets_energy_source_length_check
    CHECK (energy_source IS NULL OR char_length(btrim(energy_source)) BETWEEN 1 AND 60);

CREATE UNIQUE INDEX fleet_assets_workspace_vin_unique_idx
  ON public.fleet_assets(workspace_id, upper(btrim(vin)))
  WHERE vin IS NOT NULL;
CREATE UNIQUE INDEX fleet_assets_workspace_serial_unique_idx
  ON public.fleet_assets(workspace_id, upper(btrim(serial_number)))
  WHERE serial_number IS NOT NULL;

COMMENT ON COLUMN public.fleet_assets.vin IS 'Optional vehicle identification number; stored only when applicable and supplied.';
COMMENT ON COLUMN public.fleet_assets.serial_number IS 'Optional manufacturer serial number for equipment or other assets.';
COMMENT ON COLUMN public.fleet_assets.energy_source IS 'Free-text fuel or energy source; deliberately configurable across asset categories and sectors.';

COMMIT;

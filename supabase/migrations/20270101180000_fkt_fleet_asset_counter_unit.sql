BEGIN;

ALTER TABLE public.fleet_assets
  ADD COLUMN counter_unit text;

ALTER TABLE public.fleet_assets
  ADD CONSTRAINT fleet_assets_counter_unit_length
  CHECK (counter_unit IS NULL OR char_length(btrim(counter_unit)) BETWEEN 1 AND 32);

COMMENT ON COLUMN public.fleet_assets.counter_unit IS
  'Unidade livre do contador do activo (por exemplo km, h ou ciclos); não é inferida pelo sistema.';

COMMIT;

-- Optional technical identifiers for vehicles, equipment and other assets.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

SELECT plan(8);

SELECT has_column('public','fleet_assets','vin','Fleet assets store an optional VIN');
SELECT has_column('public','fleet_assets','serial_number','Fleet assets store an optional serial number');
SELECT has_column('public','fleet_assets','energy_source','Fleet assets store a configurable energy source');
SELECT has_column('public','fleet_assets','counter_unit','Fleet assets store an optional counter unit');
SELECT ok(
  EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname='public' AND tablename='fleet_assets' AND indexname='fleet_assets_workspace_vin_unique_idx'),
  'VIN uniqueness is scoped to the workspace'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname='public' AND tablename='fleet_assets' AND indexname='fleet_assets_workspace_serial_unique_idx'),
  'Serial number uniqueness is scoped to the workspace'
);
SELECT ok(
  (SELECT pg_get_constraintdef(oid) LIKE '%char_length%'
   FROM pg_constraint WHERE conrelid='public.fleet_assets'::regclass
     AND conname='fleet_assets_energy_source_length_check'),
  'Energy source has a bounded length without a sector-specific enum'
);
SELECT ok(
  (SELECT pg_get_constraintdef(oid) LIKE '%char_length%'
      AND pg_get_constraintdef(oid) LIKE '%32%'
   FROM pg_constraint WHERE conrelid='public.fleet_assets'::regclass
     AND conname='fleet_assets_counter_unit_length'),
  'Counter unit is optional and bounded to 32 characters'
);

SELECT * FROM finish();

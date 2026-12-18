-- FKT Fleet operational event history: schema and access controls.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

SELECT plan(12);

SELECT has_table('public','fleet_events','Fleet operational events table exists');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.fleet_events'::regclass),'Fleet events has RLS enabled');
SELECT ok(EXISTS (
  SELECT 1 FROM pg_policy WHERE polrelid='public.fleet_events'::regclass AND polname='fleet_events_select'
),'Fleet events has an explicit read policy');
SELECT ok(EXISTS (
  SELECT 1 FROM pg_policy WHERE polrelid='public.fleet_events'::regclass AND polname='fleet_events_insert'
),'Fleet events has an explicit insert policy');
SELECT ok(NOT has_table_privilege('authenticated','public.fleet_events','UPDATE'),'Authenticated clients cannot update event history');
SELECT ok(NOT has_table_privilege('authenticated','public.fleet_events','DELETE'),'Authenticated clients cannot delete event history');
SELECT ok(has_table_privilege('authenticated','public.fleet_events','SELECT'),'Authenticated clients have table-level SELECT privilege');
SELECT ok(has_table_privilege('authenticated','public.fleet_events','INSERT'),'Authenticated clients have table-level INSERT privilege');
SELECT ok(EXISTS (
  SELECT 1 FROM pg_constraint WHERE conrelid='public.fleet_events'::regclass
    AND conname='fleet_events_asset_workspace_fk'
),'Fleet events enforce asset/workspace consistency');
SELECT ok(EXISTS (
  SELECT 1 FROM pg_constraint WHERE conrelid='public.fleet_events'::regclass
    AND conname LIKE '%event_type_check%'
),'Fleet events restrict event types');
SELECT ok(EXISTS (
  SELECT 1 FROM pg_constraint WHERE conrelid='public.fleet_events'::regclass
    AND conname LIKE '%amount_check%'
),'Fleet event amounts cannot be negative');
SELECT ok(EXISTS (
  SELECT 1 FROM pg_constraint WHERE conrelid='public.fleet_events'::regclass
    AND conname LIKE '%odometer_reading_check%'
),'Fleet event odometer readings cannot be negative');

SELECT * FROM finish();

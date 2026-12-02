-- FKT Perito phase 11: measurement and analysis RPC security.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(11);

SELECT ok(to_regprocedure('public.perito_create_measurement(uuid,uuid,text,numeric,text,text,text,timestamptz)') IS NOT NULL,
  'Measurement RPC exists');
SELECT ok(to_regprocedure('public.perito_create_analysis_entry(uuid,uuid,text,text,text,text)') IS NOT NULL,
  'Analysis entry RPC exists');
SELECT ok(
  NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.perito_create_measurement(uuid,uuid,text,numeric,text,text,text,timestamptz)'::regprocedure)
  AND (SELECT prosecdef FROM pg_proc WHERE oid='private.perito_create_measurement(uuid,uuid,text,numeric,text,text,text,timestamptz)'::regprocedure),
  'Measurement wrapper is invoker and private operation is definer');
SELECT ok(
  NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.perito_create_analysis_entry(uuid,uuid,text,text,text,text)'::regprocedure)
  AND (SELECT prosecdef FROM pg_proc WHERE oid='private.perito_create_analysis_entry(uuid,uuid,text,text,text,text)'::regprocedure),
  'Analysis wrapper is invoker and private operation is definer');
SELECT ok(
  has_function_privilege('authenticated','public.perito_create_measurement(uuid,uuid,text,numeric,text,text,text,timestamptz)','EXECUTE')
  AND NOT has_function_privilege('anon','public.perito_create_measurement(uuid,uuid,text,numeric,text,text,text,timestamptz)','EXECUTE'),
  'Only authenticated can invoke measurement RPC');
SELECT ok(
  has_function_privilege('authenticated','public.perito_create_analysis_entry(uuid,uuid,text,text,text,text)','EXECUTE')
  AND NOT has_function_privilege('anon','public.perito_create_analysis_entry(uuid,uuid,text,text,text,text)','EXECUTE'),
  'Only authenticated can invoke analysis RPC');
SELECT ok(
  NOT has_table_privilege('authenticated','public.perito_measurements','INSERT')
  AND NOT has_table_privilege('authenticated','public.perito_analysis_entries','INSERT'),
  'Authenticated users cannot insert directly into measurement or analysis tables');
SELECT ok(
  (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid='private.perito_create_measurement(uuid,uuid,text,numeric,text,text,text,timestamptz)'::regprocedure)
  AND (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid='private.perito_create_analysis_entry(uuid,uuid,text,text,text,text)'::regprocedure),
  'Private RPCs fix search_path');
SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid='private.perito_assert_workspace_write(uuid)'::regprocedure),
  'Both creation operations rely on the shared server-side workspace authorization helper');
SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.perito_measurements'::regclass AND contype='f')
  AND EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.perito_analysis_entries'::regclass AND contype='f'),
  'Measurement and analysis rows retain observation foreign-key constraints');
SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.perito_analysis_entries'::regclass AND conname LIKE '%entry_type%'),
  'Analysis entry type is constrained by the table schema');
SELECT * FROM finish();
ROLLBACK;

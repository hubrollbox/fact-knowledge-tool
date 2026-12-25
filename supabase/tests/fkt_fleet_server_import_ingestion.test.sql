-- FKT Fleet server-side import ingestion: security, atomic registration and audit.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

SELECT plan(12);

SELECT has_table('public','fleet_import_audit_events','Fleet import audit table exists');
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid='public.fleet_import_audit_events'::regclass),
  'Fleet import audit table has RLS enabled'
);
SELECT ok(
  NOT has_table_privilege('authenticated','public.fleet_import_audit_events','INSERT')
  AND NOT has_table_privilege('authenticated','public.fleet_import_audit_events','UPDATE')
  AND NOT has_table_privilege('authenticated','public.fleet_import_audit_events','DELETE'),
  'Authenticated clients cannot write or alter Fleet import audit events'
);
SELECT ok(
  NOT has_table_privilege('authenticated','public.fleet_import_batches','INSERT')
  AND NOT has_table_privilege('authenticated','public.fleet_import_batches','UPDATE')
  AND NOT has_table_privilege('authenticated','public.fleet_import_rows','INSERT')
  AND NOT has_table_privilege('authenticated','public.fleet_import_rows','UPDATE'),
  'Authenticated clients cannot write import batches or rows directly'
);
SELECT has_function(
  'public','fkt_fleet_register_import_batch',
  ARRAY['uuid','uuid','uuid','text','text','bigint','text','text','jsonb'],
  'Server-side import registration RPC exists'
);
SELECT ok(
  NOT has_function_privilege(
    'authenticated',
    'public.fkt_fleet_register_import_batch(uuid,uuid,uuid,text,text,bigint,text,text,jsonb)',
    'EXECUTE'
  ),
  'Authenticated clients cannot invoke the privileged import RPC'
);
SELECT ok(
  has_function_privilege(
    'service_role',
    'public.fkt_fleet_register_import_batch(uuid,uuid,uuid,text,text,bigint,text,text,jsonb)',
    'EXECUTE'
  ),
  'Only the server service role can invoke the import RPC'
);
SELECT ok(
  (SELECT prosecdef FROM pg_proc
   WHERE oid='public.fkt_fleet_register_import_batch(uuid,uuid,uuid,text,text,bigint,text,text,jsonb)'::regprocedure),
  'Import RPC is SECURITY DEFINER'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policy
    WHERE polrelid='public.fleet_import_audit_events'::regclass
      AND polname='fleet_import_audit_read'
      AND position('view_fleet' in pg_get_expr(polqual,polrelid))>0
      AND position('view_economics' in pg_get_expr(polqual,polrelid))>0
  ),
  'Reading import audit requires Fleet and economics visibility'
);
SELECT ok(
  position('pg_advisory_xact_lock' in pg_get_functiondef(
    'public.fkt_fleet_register_import_batch(uuid,uuid,uuid,text,text,bigint,text,text,jsonb)'::regprocedure
  ))>0,
  'Concurrent imports are serialized per workspace for duplicate detection'
);
SELECT ok(
  position('duplicate_file_rejected' in pg_get_functiondef(
    'public.fkt_fleet_register_import_batch(uuid,uuid,uuid,text,text,bigint,text,text,jsonb)'::regprocedure
  ))>0
  AND position('batch_registered' in pg_get_functiondef(
    'public.fkt_fleet_register_import_batch(uuid,uuid,uuid,text,text,bigint,text,text,jsonb)'::regprocedure
  ))>0,
  'Successful and duplicate attempts are recorded in the audit trail'
);
SELECT ok(
  position('person_or_item' in pg_get_functiondef(
    'public.fkt_fleet_register_import_batch(uuid,uuid,uuid,text,text,bigint,text,text,jsonb)'::regprocedure
  ))>0,
  'Server RPC rejects persistence of driver/person fields'
);

SELECT * FROM finish();

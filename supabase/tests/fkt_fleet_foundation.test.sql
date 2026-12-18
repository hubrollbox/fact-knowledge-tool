-- FKT Fleet foundation: schema, activation and permission guardrails.
-- This test is read-only against the migration schema and does not create customer data.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

SELECT plan(39);

SELECT has_table('public','fleet_assets','Fleet assets table exists');
SELECT has_table('public','fleet_assignments','Fleet assignments table exists');
SELECT has_table('public','fleet_contracts','Fleet contracts table exists');
SELECT has_table('public','fleet_contract_versions','Fleet contract versions table exists');
SELECT has_table('public','fleet_sources','Fleet source registry table exists');
SELECT has_table('public','fleet_import_batches','Fleet import batches table exists');
SELECT has_table('public','fleet_import_rows','Fleet import rows table exists');
SELECT has_table('private','fleet_member_capability_grants','Fleet capability grants are private');

SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.fleet_assets'::regclass),'Fleet assets has RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.fleet_assignments'::regclass),'Fleet assignments has RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.fleet_contracts'::regclass),'Fleet contracts has RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.fleet_contract_versions'::regclass),'Fleet contract versions has RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.fleet_sources'::regclass),'Fleet sources has RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.fleet_import_batches'::regclass),'Fleet import batches has RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.fleet_import_rows'::regclass),'Fleet import rows has RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='private.fleet_member_capability_grants'::regclass),'Fleet grants have RLS enabled');

SELECT has_function('private','fleet_has_capability',ARRAY['uuid','text'],'Fleet capability helper exists');
SELECT has_function('public','fkt_fleet_grant_capability',ARRAY['uuid','uuid','text','text'],'Fleet grant RPC exists');
SELECT has_function('public','fkt_fleet_revoke_capability',ARRAY['uuid','uuid','text'],'Fleet revoke RPC exists');
SELECT has_function('public','fkt_fleet_can',ARRAY['uuid','text'],'Fleet capability check RPC exists');

SELECT has_policy('public','fleet_assets','fleet_assets_select','Fleet assets have an explicit read policy');
SELECT has_policy('public','fleet_assignments','fleet_assignments_insert','Fleet assignments have an explicit write policy');
SELECT has_policy('public','fleet_contracts','fleet_contracts_update','Fleet contracts have an explicit update policy');
SELECT has_policy('public','fleet_contract_versions','fleet_contract_versions_select','Fleet contract terms have a restricted read policy');
SELECT has_policy('public','fleet_contract_versions','fleet_contract_versions_insert','Fleet contract versions have an explicit write policy');
SELECT has_policy('public','fleet_sources','fleet_sources_select','Fleet sources have an explicit read policy');
SELECT has_policy('public','fleet_sources','fleet_sources_insert','Fleet sources have an explicit insert policy');
SELECT has_policy('public','fleet_sources','fleet_sources_update','Fleet sources have an explicit update policy');
SELECT has_policy('public','fleet_import_batches','fleet_import_batches_select','Fleet import batches have a read policy');
SELECT has_policy('public','fleet_import_rows','fleet_import_rows_select','Fleet import rows have a read policy');
SELECT ok(NOT has_table_privilege('authenticated','public.fleet_import_batches','INSERT'),'Authenticated clients cannot create import batches directly');
SELECT ok(NOT has_table_privilege('authenticated','public.fleet_import_batches','UPDATE'),'Authenticated clients cannot change import batch state directly');
SELECT ok(NOT has_table_privilege('authenticated','public.fleet_import_rows','INSERT'),'Authenticated clients cannot create import rows directly');
SELECT ok(NOT has_table_privilege('authenticated','public.fleet_import_rows','UPDATE'),'Authenticated clients cannot change import rows directly');
SELECT ok(
  position('view_fleet' in COALESCE((
    SELECT pg_get_expr(polqual,polrelid) FROM pg_policy
    WHERE polrelid='public.fleet_import_rows'::regclass AND polname='fleet_import_rows_select'
  ),''))>0
  AND position('view_economics' in COALESCE((
    SELECT pg_get_expr(polqual,polrelid) FROM pg_policy
    WHERE polrelid='public.fleet_import_rows'::regclass AND polname='fleet_import_rows_select'
  ),''))>0,
  'Reading imported source rows requires Fleet and economics visibility'
);
SELECT ok(
  position('view_fleet' in COALESCE((
    SELECT pg_get_expr(polqual,polrelid)
    FROM pg_policy
    WHERE polrelid='public.fleet_contract_versions'::regclass
      AND polname='fleet_contract_versions_select'
  ),''))>0
  AND position('view_economics' in COALESCE((
    SELECT pg_get_expr(polqual,polrelid)
    FROM pg_policy
    WHERE polrelid='public.fleet_contract_versions'::regclass
      AND polname='fleet_contract_versions_select'
  ),''))>0,
  'Reading contract terms requires Fleet and economics visibility'
);

SELECT ok(
  position('view_fleet' in COALESCE((
    SELECT pg_get_expr(polwithcheck,polrelid)
    FROM pg_policy
    WHERE polrelid='public.fleet_contract_versions'::regclass
      AND polname='fleet_contract_versions_insert'
  ),''))>0
  AND position('manage_fleet' in COALESCE((
    SELECT pg_get_expr(polwithcheck,polrelid)
    FROM pg_policy
    WHERE polrelid='public.fleet_contract_versions'::regclass
      AND polname='fleet_contract_versions_insert'
  ),''))>0
  AND position('view_economics' in COALESCE((
    SELECT pg_get_expr(polwithcheck,polrelid)
    FROM pg_policy
    WHERE polrelid='public.fleet_contract_versions'::regclass
      AND polname='fleet_contract_versions_insert'
  ),''))>0,
  'Creating contract versions requires Fleet visibility, management and economics capabilities'
);

SELECT ok(
  position('fleet' in pg_get_functiondef('private.fkt_global_admin_activate_module(uuid,text,text)'::regprocedure))>0
  AND position('compliance' in pg_get_functiondef('private.fkt_global_admin_activate_module(uuid,text,text)'::regprocedure))>0,
  'Global Admin activation retains Compliance and adds Fleet'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint
    WHERE conrelid='public.workspace_modules'::regclass
      AND conname='workspace_modules_slug_check'
      AND pg_get_constraintdef(oid) LIKE '%fleet%'),
  'workspace_modules slug constraint accepts Fleet'
);
SELECT ok(
  NOT has_table_privilege('authenticated','private.fleet_member_capability_grants','SELECT'),
  'Authenticated clients cannot read Fleet grants directly'
);

SELECT * FROM finish();

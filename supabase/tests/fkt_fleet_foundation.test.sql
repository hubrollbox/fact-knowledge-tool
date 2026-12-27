-- FKT Fleet foundation: schema, activation and permission guardrails.
-- This test is read-only against the migration schema and does not create customer data.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

SELECT plan(51);

SELECT has_table('public','fleet_assets','Fleet assets table exists');
SELECT has_table('public','fleet_assignments','Fleet assignments table exists');
SELECT has_table('public','fleet_contracts','Fleet contracts table exists');
SELECT has_table('public','fleet_contract_versions','Fleet contract versions table exists');
SELECT has_table('public','fleet_contract_revenue_commitments','Fleet contractual revenue commitments table exists');
SELECT has_table('public','fleet_sources','Fleet source registry table exists');
SELECT has_table('public','fleet_import_batches','Fleet import batches table exists');
SELECT has_table('public','fleet_import_rows','Fleet import rows table exists');
SELECT has_table('private','fleet_member_capability_grants','Fleet capability grants are private');

SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.fleet_assets'::regclass),'Fleet assets has RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.fleet_assignments'::regclass),'Fleet assignments has RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.fleet_contracts'::regclass),'Fleet contracts has RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.fleet_contract_versions'::regclass),'Fleet contract versions has RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.fleet_contract_revenue_commitments'::regclass),'Fleet contractual revenue commitments have RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.fleet_sources'::regclass),'Fleet sources has RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.fleet_import_batches'::regclass),'Fleet import batches has RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.fleet_import_rows'::regclass),'Fleet import rows has RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='private.fleet_member_capability_grants'::regclass),'Fleet grants have RLS enabled');

SELECT has_function('private','fleet_has_capability',ARRAY['uuid','text'],'Fleet capability helper exists');
SELECT has_function('public','fkt_fleet_grant_capability',ARRAY['uuid','uuid','text','text'],'Fleet grant RPC exists');
SELECT has_function('public','fkt_fleet_revoke_capability',ARRAY['uuid','uuid','text'],'Fleet revoke RPC exists');
SELECT has_function('public','fkt_fleet_can',ARRAY['uuid','text'],'Fleet capability check RPC exists');

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policy p
    JOIN pg_class c ON c.oid=p.polrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname='fleet_assets' AND p.polname='fleet_assets_select'
  ),
  'Fleet assets have an explicit read policy'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policy p
    JOIN pg_class c ON c.oid=p.polrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname='fleet_assignments' AND p.polname='fleet_assignments_insert'
  ),
  'Fleet assignments have an explicit write policy'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policy p
    JOIN pg_class c ON c.oid=p.polrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname='fleet_contracts' AND p.polname='fleet_contracts_update'
  ),
  'Fleet contracts have an explicit update policy'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policy p
    JOIN pg_class c ON c.oid=p.polrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname='fleet_contract_versions' AND p.polname='fleet_contract_versions_select'
  ),
  'Fleet contract terms have a restricted read policy'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policy p
    JOIN pg_class c ON c.oid=p.polrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname='fleet_contract_versions' AND p.polname='fleet_contract_versions_insert'
  ),
  'Fleet contract versions have an explicit write policy'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policy p
    JOIN pg_class c ON c.oid=p.polrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname='fleet_sources' AND p.polname='fleet_sources_select'
  ),
  'Fleet sources have an explicit read policy'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policy p
    JOIN pg_class c ON c.oid=p.polrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname='fleet_sources' AND p.polname='fleet_sources_insert'
  ),
  'Fleet sources have an explicit insert policy'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policy p
    JOIN pg_class c ON c.oid=p.polrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname='fleet_sources' AND p.polname='fleet_sources_update'
  ),
  'Fleet sources have an explicit update policy'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policy p
    JOIN pg_class c ON c.oid=p.polrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname='fleet_import_batches' AND p.polname='fleet_import_batches_select'
  ),
  'Fleet import batches have a read policy'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policy p
    JOIN pg_class c ON c.oid=p.polrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname='fleet_import_rows' AND p.polname='fleet_import_rows_select'
  ),
  'Fleet import rows have a read policy'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_policy WHERE polrelid='public.fleet_contract_revenue_commitments'::regclass AND polname='fleet_contract_revenue_commitments_select'),
  'Fleet contractual receivables have an explicit read policy'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_policy WHERE polrelid='public.fleet_contract_revenue_commitments'::regclass AND polname='fleet_contract_revenue_commitments_insert'),
  'Fleet contractual receivables have a restricted insert policy'
);
SELECT ok(
  NOT has_table_privilege('authenticated','public.fleet_contract_revenue_commitments','UPDATE')
  AND NOT has_table_privilege('authenticated','public.fleet_contract_revenue_commitments','DELETE'),
  'Contractual receivables are immutable to authenticated clients'
);
SELECT ok(
  (SELECT pg_get_expr(polqual,polrelid) LIKE '%view_finance%'
   FROM pg_policy WHERE polrelid='public.fleet_contract_revenue_commitments'::regclass
     AND polname='fleet_contract_revenue_commitments_select'),
  'Reading contractual receivables requires Finance view permission'
);
SELECT ok(
  (SELECT pg_get_expr(polwithcheck,polrelid) LIKE '%manage_items%'
   FROM pg_policy WHERE polrelid='public.fleet_contract_revenue_commitments'::regclass
     AND polname='fleet_contract_revenue_commitments_insert'),
  'Creating contractual receivables requires Finance item management permission'
);
SELECT has_function('public','fkt_finance_can',ARRAY['uuid','text'],'Finance capability probe exists for scoped clients');
SELECT ok(
  has_function_privilege('authenticated','public.fkt_finance_can(uuid,text)','EXECUTE')
  AND NOT has_function_privilege('anon','public.fkt_finance_can(uuid,text)','EXECUTE'),
  'Finance capability probe is available only to authenticated users'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.fleet_contract_revenue_commitments'::regclass
    AND tgname='fleet_contract_revenue_create_finance_item' AND NOT tgisinternal),
  'Each contractual receivable creates its Core Finance commitment'
);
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
  position('fleet' in lower(pg_get_functiondef('private.fkt_global_admin_activate_module(uuid,text,text)'::regprocedure)))>0,
  'Global Admin activation adds Fleet'
);
SELECT ok(
  position('NOT IN' in pg_get_functiondef('private.fkt_global_admin_activate_module(uuid,text,text)'::regprocedure)) > 0
  AND position('compliance' in substring(
    pg_get_functiondef('private.fkt_global_admin_activate_module(uuid,text,text)'::regprocedure)
    from position('NOT IN' in pg_get_functiondef('private.fkt_global_admin_activate_module(uuid,text,text)'::regprocedure))
    for 200
  )) = 0
  AND position('fleet' in substring(
    pg_get_functiondef('private.fkt_global_admin_activate_module(uuid,text,text)'::regprocedure)
    from position('NOT IN' in pg_get_functiondef('private.fkt_global_admin_activate_module(uuid,text,text)'::regprocedure))
    for 200
  )) > 0,
  'Global Admin activation excludes Compliance until F1 approval'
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

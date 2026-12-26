-- FKT Compliance F1 treatment register: schema, RLS, grants and RPC contract.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(22);

SELECT has_table('public', 'compliance_profiles', 'organisation profile table exists');
SELECT has_table('public', 'compliance_treatments', 'treatment register table exists');
SELECT has_table('public', 'compliance_treatment_revisions', 'immutable revision table exists');

SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid='public.compliance_profiles'::regclass)
  AND (SELECT relrowsecurity FROM pg_class WHERE oid='public.compliance_treatments'::regclass)
  AND (SELECT relrowsecurity FROM pg_class WHERE oid='public.compliance_treatment_revisions'::regclass),
  'RLS is enabled on all F1 operational tables'
);

SELECT ok(
  has_table_privilege('authenticated','public.compliance_treatments','SELECT')
  AND NOT has_table_privilege('authenticated','public.compliance_treatments','INSERT')
  AND NOT has_table_privilege('authenticated','public.compliance_treatments','UPDATE')
  AND NOT has_table_privilege('authenticated','public.compliance_treatments','DELETE'),
  'Authenticated users have read-only table privileges'
);

SELECT ok(
  NOT has_table_privilege('anon','public.compliance_treatments','SELECT')
  AND NOT has_table_privilege('anon','public.compliance_treatments','INSERT'),
  'Anonymous users have no treatment table privileges'
);

SELECT ok(
  to_regprocedure('public.compliance_save_profile(uuid,text,text,text,text,text,text,text)') IS NOT NULL,
  'Organisation profile save RPC exists'
);

SELECT ok(
  NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.compliance_save_profile(uuid,text,text,text,text,text,text,text)'::regprocedure)
  AND (SELECT prosecdef FROM pg_proc WHERE oid='private.compliance_save_profile(uuid,text,text,text,text,text,text,text)'::regprocedure),
  'Profile public wrapper is SECURITY INVOKER and private operation is SECURITY DEFINER'
);

SELECT ok(
  has_function_privilege('authenticated','public.compliance_save_profile(uuid,text,text,text,text,text,text,text)','EXECUTE')
  AND NOT has_function_privilege('anon','public.compliance_save_profile(uuid,text,text,text,text,text,text,text)','EXECUTE'),
  'Only authenticated users can invoke the guarded profile RPC'
);

SELECT ok(
  to_regprocedure('public.compliance_save_treatment(uuid,uuid,text,text,text,text,text[],text[],text[],text[],boolean,text[],text,text,text,boolean,text,text,text)') IS NOT NULL,
  'Treatment save RPC exists with explicit typed arguments'
);

SELECT ok(
  NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.compliance_save_treatment(uuid,uuid,text,text,text,text,text[],text[],text[],text[],boolean,text[],text,text,text,boolean,text,text,text)'::regprocedure)
  AND (SELECT prosecdef FROM pg_proc WHERE oid='private.compliance_save_treatment(uuid,uuid,text,text,text,text,text[],text[],text[],text[],boolean,text[],text,text,text,boolean,text,text,text)'::regprocedure),
  'Public wrapper is SECURITY INVOKER and private operation is SECURITY DEFINER'
);

SELECT ok(
  has_function_privilege('authenticated','public.compliance_save_treatment(uuid,uuid,text,text,text,text,text[],text[],text[],text[],boolean,text[],text,text,text,boolean,text,text,text)','EXECUTE')
  AND NOT has_function_privilege('anon','public.compliance_save_treatment(uuid,uuid,text,text,text,text,text[],text[],text[],text[],boolean,text[],text,text,text,boolean,text,text,text)','EXECUTE'),
  'Only authenticated users can invoke the guarded RPC'
);

SELECT ok(
  NOT has_table_privilege('authenticated','public.compliance_treatment_revisions','UPDATE')
  AND NOT has_table_privilege('authenticated','public.compliance_treatment_revisions','DELETE'),
  'Treatment revisions cannot be directly changed or deleted'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.compliance_profiles'::regclass
      AND pg_get_constraintdef(oid) ILIKE '%country_code%'
  ),
  'Organisation profile enforces country code format'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.compliance_treatments'::regclass
      AND conname='compliance_treatments_reference_unique'
  ),
  'Treatment reference is unique inside each workspace'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.compliance_treatment_revisions'::regclass
      AND contype='f'
      AND pg_get_constraintdef(oid) ILIKE '%treatment_id, workspace_id%'
  ),
  'Revision references its treatment and workspace together'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid='public.compliance_treatment_revisions'::regclass
      AND tgname='compliance_treatment_revisions_immutable'
      AND NOT tgisinternal
  ),
  'Treatment revision mutation trigger is installed'
);

-- Exercise the trigger function itself: direct table grants alone do not prove immutability.
CREATE TEMP TABLE compliance_revision_immutability_probe (id integer PRIMARY KEY);
CREATE TRIGGER compliance_revision_immutability_probe_trigger
  BEFORE UPDATE OR DELETE ON pg_temp.compliance_revision_immutability_probe
  FOR EACH ROW EXECUTE FUNCTION private.compliance_reject_revision_mutation();
INSERT INTO pg_temp.compliance_revision_immutability_probe (id) VALUES (1);

SELECT throws_ok(
  $$UPDATE pg_temp.compliance_revision_immutability_probe SET id = 2 WHERE id = 1$$,
  '55000', 'Treatment revisions are immutable',
  'Immutable revision trigger rejects UPDATE'
);

SELECT throws_ok(
  $$DELETE FROM pg_temp.compliance_revision_immutability_probe WHERE id = 1$$,
  '55000', 'Treatment revisions are immutable',
  'Immutable revision trigger rejects DELETE'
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
  'Compliance is excluded from Global Administrator activation'
);

SELECT ok(
  position('NOT IN' in pg_get_functiondef('private.fkt_global_admin_module_workspaces(text)'::regprocedure)) > 0
  AND position('compliance' in substring(
    pg_get_functiondef('private.fkt_global_admin_module_workspaces(text)'::regprocedure)
    from position('NOT IN' in pg_get_functiondef('private.fkt_global_admin_module_workspaces(text)'::regprocedure))
    for 200
  )) = 0
  AND position('fleet' in substring(
    pg_get_functiondef('private.fkt_global_admin_module_workspaces(text)'::regprocedure)
    from position('NOT IN' in pg_get_functiondef('private.fkt_global_admin_module_workspaces(text)'::regprocedure))
    for 200
  )) > 0,
  'Compliance is excluded from Global Administrator activation workspace listing'
);

SELECT ok(
  position('if _module_slug = ''juridico''' in lower(
    pg_get_functiondef('private.fkt_global_admin_activate_module(uuid,text,text)'::regprocedure)
  )) > 0
  AND position('o fkt lex permanece em avaliação por convite' in lower(
    pg_get_functiondef('private.fkt_global_admin_activate_module(uuid,text,text)'::regprocedure)
  )) > 0,
  'Global Admin direct activation keeps Lex invitation-only after final module guards'
);

SELECT * FROM finish();
ROLLBACK;

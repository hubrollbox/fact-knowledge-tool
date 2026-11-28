-- FKT Inspect operational foundation: establishment memberships, areas and equipment.
-- Run with: supabase test db --local

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(21);

SELECT ok(to_regclass('public.inspect_establishment_memberships') IS NOT NULL, 'Tabela de funções por estabelecimento existe');
SELECT ok(to_regclass('public.inspect_areas') IS NOT NULL, 'Tabela de áreas existe');
SELECT ok(to_regclass('public.inspect_equipment') IS NOT NULL, 'Tabela de equipamentos existe');

SELECT ok(
  (SELECT bool_and(relrowsecurity) FROM pg_class
   WHERE oid IN (
     'public.inspect_establishment_memberships'::regclass,
     'public.inspect_areas'::regclass,
     'public.inspect_equipment'::regclass
   )),
  'RLS activa nas três tabelas'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM unnest(ARRAY[
      'inspect_establishment_memberships','inspect_areas','inspect_equipment'
    ]) AS t(table_name)
    WHERE has_table_privilege('anon', format('public.%I', table_name), 'SELECT')
       OR has_table_privilege('anon', format('public.%I', table_name), 'INSERT')
       OR has_table_privilege('anon', format('public.%I', table_name), 'UPDATE')
       OR has_table_privilege('anon', format('public.%I', table_name), 'DELETE')
  ),
  'anon não tem privilégios nas tabelas operacionais'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM unnest(ARRAY[
      'inspect_establishment_memberships','inspect_areas','inspect_equipment'
    ]) AS t(table_name)
    WHERE has_table_privilege('authenticated', format('public.%I', table_name), 'DELETE')
  ),
  'authenticated não tem DELETE directo'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public'
      AND tablename IN ('inspect_establishment_memberships','inspect_areas','inspect_equipment')
      AND cmd='DELETE'
  ),
  'Não existem policies DELETE'
);

SELECT ok(
  (SELECT count(*) = 3 FROM pg_policies
   WHERE schemaname='public'
     AND tablename IN ('inspect_establishment_memberships','inspect_areas','inspect_equipment')
     AND cmd='SELECT'),
  'Cada tabela tem policy SELECT'
);

SELECT ok(
  (SELECT count(*) = 3 FROM pg_policies
   WHERE schemaname='public'
     AND tablename IN ('inspect_establishment_memberships','inspect_areas','inspect_equipment')
     AND cmd='INSERT'),
  'Cada tabela tem policy INSERT'
);

SELECT ok(
  (SELECT count(*) = 3 FROM pg_policies
   WHERE schemaname='public'
     AND tablename IN ('inspect_establishment_memberships','inspect_areas','inspect_equipment')
     AND cmd='UPDATE'),
  'Cada tabela tem policy UPDATE'
);

SELECT ok(
  (SELECT with_check LIKE '%workspace_role_for_current_user%'
          AND with_check LIKE '%owner%'
          AND with_check LIKE '%admin%'
   FROM pg_policies
   WHERE schemaname='public'
     AND tablename='inspect_establishment_memberships'
     AND cmd='INSERT'),
  'Só owner/admin pode atribuir funções internas do estabelecimento'
);

SELECT ok(
  has_table_privilege('authenticated','public.inspect_establishment_memberships','SELECT')
  AND has_table_privilege('authenticated','public.inspect_areas','SELECT')
  AND has_table_privilege('authenticated','public.inspect_equipment','SELECT'),
  'authenticated tem SELECT sujeito a RLS'
);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_establishment_memberships'::regclass AND conname='inspect_establishment_memberships_establishment_org_fk')
  AND EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_areas'::regclass AND conname='inspect_areas_establishment_org_fk')
  AND EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_equipment'::regclass AND conname='inspect_equipment_establishment_org_fk'),
  'Memberships, áreas e equipamentos estão presos à organização e estabelecimento'
);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_equipment'::regclass AND conname='inspect_equipment_area_scope_fk'),
  'Equipamento só pode referir uma área do mesmo estabelecimento'
);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_establishment_memberships'::regclass AND conname='inspect_establishment_memberships_no_overlap' AND contype='x'),
  'Atribuições funcionais iguais não podem sobrepor-se no tempo'
);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_establishment_memberships'::regclass AND tgname='inspect_establishment_memberships_00_period_guard' AND NOT tgisinternal),
  'Trigger temporal protege as atribuições funcionais'
);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_establishment_memberships'::regclass AND tgname='inspect_establishment_memberships_actor_fields' AND NOT tgisinternal)
  AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_areas'::regclass AND tgname='inspect_areas_actor_fields' AND NOT tgisinternal)
  AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.inspect_equipment'::regclass AND tgname='inspect_equipment_actor_fields' AND NOT tgisinternal),
  'As três tabelas derivam autoria no servidor'
);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_establishment_memberships'::regclass AND conname='inspect_establishment_memberships_valid_period_check')
  AND EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.inspect_equipment'::regclass AND conname='inspect_equipment_lifecycle_check'),
  'Períodos e ciclo de vida têm constraints'
);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='inspect_areas_establishment_code_unique')
  AND EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='inspect_equipment_establishment_code_active_unique'),
  'Códigos são únicos no âmbito do estabelecimento'
);

SELECT ok(
  NOT has_table_privilege('authenticated','public.inspect_establishment_memberships','TRUNCATE')
  AND NOT has_table_privilege('authenticated','public.inspect_areas','TRUNCATE')
  AND NOT has_table_privilege('authenticated','public.inspect_equipment','TRUNCATE'),
  'authenticated não tem TRUNCATE'
);

SELECT ok(
  NOT has_function_privilege('authenticated','private.inspect_guard_establishment_membership_period()','EXECUTE')
  AND NOT has_function_privilege('anon','private.inspect_guard_establishment_membership_period()','EXECUTE'),
  'A função trigger temporal não é invocável directamente'
);

SELECT * FROM finish();
ROLLBACK;

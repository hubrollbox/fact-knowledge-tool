CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;

SELECT plan(35);

SELECT ok(to_regclass('public.core_catalog_categories') IS NOT NULL, 'Tabela de categorias criada');
SELECT ok(to_regclass('public.core_units') IS NOT NULL, 'Tabela de unidades criada');
SELECT ok(to_regclass('public.core_tax_profiles') IS NOT NULL, 'Tabela de perfis fiscais criada');
SELECT ok(to_regclass('public.core_catalog_items') IS NOT NULL, 'Tabela de artigos criada');

SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.core_catalog_categories'::regclass), 'RLS activa em categorias');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.core_units'::regclass), 'RLS activa em unidades');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.core_tax_profiles'::regclass), 'RLS activa em perfis fiscais');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.core_catalog_items'::regclass), 'RLS activa em artigos');

SELECT ok(EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='core_catalog_categories' AND policyname='core_activity_access_gate' AND permissive='RESTRICTIVE' AND cmd='ALL' AND qual ILIKE '%fkt_account_is_approved()%' AND qual ILIKE '%workspace_core_access_allowed(workspace_id)%' AND with_check ILIKE '%fkt_account_is_approved()%' AND with_check ILIKE '%workspace_core_access_allowed(workspace_id)%'), 'Categorias preservam aprovação da conta e elegibilidade Core');
SELECT ok(EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='core_units' AND policyname='core_activity_access_gate' AND permissive='RESTRICTIVE' AND cmd='ALL' AND qual ILIKE '%fkt_account_is_approved()%' AND qual ILIKE '%workspace_core_access_allowed(workspace_id)%' AND with_check ILIKE '%fkt_account_is_approved()%' AND with_check ILIKE '%workspace_core_access_allowed(workspace_id)%'), 'Unidades preservam aprovação da conta e elegibilidade Core');
SELECT ok(EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='core_tax_profiles' AND policyname='core_activity_access_gate' AND permissive='RESTRICTIVE' AND cmd='ALL' AND qual ILIKE '%fkt_account_is_approved()%' AND qual ILIKE '%workspace_core_access_allowed(workspace_id)%' AND with_check ILIKE '%fkt_account_is_approved()%' AND with_check ILIKE '%workspace_core_access_allowed(workspace_id)%'), 'Perfis fiscais preservam aprovação da conta e elegibilidade Core');
SELECT ok(EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='core_catalog_items' AND policyname='core_activity_access_gate' AND permissive='RESTRICTIVE' AND cmd='ALL' AND qual ILIKE '%fkt_account_is_approved()%' AND qual ILIKE '%workspace_core_access_allowed(workspace_id)%' AND with_check ILIKE '%fkt_account_is_approved()%' AND with_check ILIKE '%workspace_core_access_allowed(workspace_id)%'), 'Artigos preservam aprovação da conta e elegibilidade Core');

SELECT ok(EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='core_catalog_categories' AND policyname='core_catalog_categories_select_workspace' AND cmd='SELECT' AND qual ILIKE '%workspace_can_read(workspace_id)%'), 'Categorias têm leitura limitada ao workspace');
SELECT ok(EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='core_units' AND policyname='core_units_select_workspace' AND cmd='SELECT' AND qual ILIKE '%workspace_can_read(workspace_id)%'), 'Unidades têm leitura limitada ao workspace');
SELECT ok(EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='core_tax_profiles' AND policyname='core_tax_profiles_select_workspace' AND cmd='SELECT' AND qual ILIKE '%workspace_can_read(workspace_id)%'), 'Perfis fiscais têm leitura limitada ao workspace');
SELECT ok(EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='core_catalog_items' AND policyname='core_catalog_items_select_workspace' AND cmd='SELECT' AND qual ILIKE '%workspace_can_read(workspace_id)%'), 'Artigos têm leitura limitada ao workspace');

SELECT ok(NOT has_table_privilege('authenticated','public.core_catalog_categories','DELETE'), 'Não há privilégio DELETE em categorias');
SELECT ok(NOT has_table_privilege('authenticated','public.core_units','DELETE'), 'Não há privilégio DELETE em unidades');
SELECT ok(NOT has_table_privilege('authenticated','public.core_tax_profiles','DELETE'), 'Não há privilégio DELETE em perfis fiscais');
SELECT ok(NOT has_table_privilege('authenticated','public.core_catalog_items','DELETE'), 'Não há privilégio DELETE em artigos');

SELECT ok(NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='core_catalog_categories' AND cmd='DELETE'), 'Não existe política DELETE para categorias');
SELECT ok(NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='core_units' AND cmd='DELETE'), 'Não existe política DELETE para unidades');
SELECT ok(NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='core_tax_profiles' AND cmd='DELETE'), 'Não existe política DELETE para perfis fiscais');
SELECT ok(NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='core_catalog_items' AND cmd='DELETE'), 'Não existe política DELETE para artigos');

SELECT ok(EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='core_catalog_categories' AND t.tgname='fkt_core_activity_track' AND NOT t.tgisinternal), 'Categorias registam actividade funcional');
SELECT ok(EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='core_units' AND t.tgname='fkt_core_activity_track' AND NOT t.tgisinternal), 'Unidades registam actividade funcional');
SELECT ok(EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='core_tax_profiles' AND t.tgname='fkt_core_activity_track' AND NOT t.tgisinternal), 'Perfis fiscais registam actividade funcional');
SELECT ok(EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='core_catalog_items' AND t.tgname='fkt_core_activity_track' AND NOT t.tgisinternal), 'Artigos registam actividade funcional');

SELECT ok(EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.core_catalog_items'::regclass AND conname='core_catalog_items_category_workspace_fk'), 'Categoria vinculada ao mesmo workspace');
SELECT ok(EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.core_catalog_items'::regclass AND conname='core_catalog_items_unit_workspace_fk'), 'Unidade vinculada ao mesmo workspace');
SELECT ok(EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.core_catalog_items'::regclass AND conname='core_catalog_items_tax_profile_workspace_fk'), 'Perfil fiscal vinculado ao mesmo workspace');

SELECT ok(EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='core_catalog_items' AND t.tgname='core_catalog_items_validate_relations' AND NOT t.tgisinternal), 'Artigos validam relações e estado activo');
SELECT ok(EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='core_catalog_categories' AND t.tgname='core_catalog_categories_validate_scope' AND NOT t.tgisinternal), 'Categorias impedem alterações incompatíveis com artigos existentes');

SELECT ok(NOT has_function_privilege('authenticated','private.validate_core_catalog_item_relations()','EXECUTE') AND NOT has_function_privilege('anon','private.validate_core_catalog_item_relations()','EXECUTE'), 'Função interna de validação não é executável pelo cliente');
SELECT ok(EXISTS (
  SELECT 1 FROM pg_trigger t
  JOIN pg_class c ON c.oid=t.tgrelid
  JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relname='core_catalog_items'
    AND t.tgname='core_catalog_items_validate_relations'
    AND pg_get_triggerdef(t.oid) ILIKE '%unit_id%'
    AND pg_get_triggerdef(t.oid) ILIKE '%default_tax_profile_id%'
), 'Alterações de unidade e perfil fiscal também activam validação');


SELECT * FROM finish();
ROLLBACK;

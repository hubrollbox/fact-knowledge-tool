DROP TRIGGER IF EXISTS core_catalog_items_validate_relations ON public.core_catalog_items;
CREATE TRIGGER core_catalog_items_validate_relations
BEFORE INSERT OR UPDATE OF workspace_id, item_type, category_id, unit_id, default_tax_profile_id
ON public.core_catalog_items
FOR EACH ROW EXECUTE FUNCTION private.validate_core_catalog_item_relations();

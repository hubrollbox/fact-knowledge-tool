BEGIN;

DO $gates$
DECLARE
  _table_name text;
BEGIN
  FOREACH _table_name IN ARRAY ARRAY[
    'core_catalog_categories',
    'core_units',
    'core_tax_profiles',
    'core_catalog_items'
  ]
  LOOP
    EXECUTE format(
      'CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (private.fkt_account_is_approved() AND private.workspace_core_access_allowed(workspace_id)) WITH CHECK (private.fkt_account_is_approved() AND private.workspace_core_access_allowed(workspace_id))',
      'core_activity_access_gate', _table_name
    );
  END LOOP;
END;
$gates$;

CREATE OR REPLACE FUNCTION private.validate_core_catalog_item_relations()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
DECLARE
  _applies_to text;
  _is_active boolean;
BEGIN
  IF NEW.category_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.category_id IS DISTINCT FROM OLD.category_id
          OR NEW.item_type IS DISTINCT FROM OLD.item_type
          OR NEW.workspace_id IS DISTINCT FROM OLD.workspace_id) THEN
    SELECT c.applies_to, c.is_active INTO _applies_to, _is_active
    FROM public.core_catalog_categories c
    WHERE c.id = NEW.category_id AND c.workspace_id = NEW.workspace_id;

    IF _applies_to IS NULL OR NOT _is_active
       OR _applies_to NOT IN (NEW.item_type, 'both') THEN
      RAISE EXCEPTION 'A categoria tem de estar activa e ser compatível com o tipo de artigo.'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  IF TG_OP = 'INSERT' OR NEW.unit_id IS DISTINCT FROM OLD.unit_id
     OR NEW.workspace_id IS DISTINCT FROM OLD.workspace_id THEN
    SELECT u.is_active INTO _is_active
    FROM public.core_units u
    WHERE u.id = NEW.unit_id AND u.workspace_id = NEW.workspace_id;

    IF _is_active IS DISTINCT FROM true THEN
      RAISE EXCEPTION 'A unidade tem de estar activa para ser atribuída.'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  IF NEW.default_tax_profile_id IS NOT NULL
     AND (TG_OP = 'INSERT'
          OR NEW.default_tax_profile_id IS DISTINCT FROM OLD.default_tax_profile_id
          OR NEW.workspace_id IS DISTINCT FROM OLD.workspace_id) THEN
    SELECT p.is_active INTO _is_active
    FROM public.core_tax_profiles p
    WHERE p.id = NEW.default_tax_profile_id AND p.workspace_id = NEW.workspace_id;

    IF _is_active IS DISTINCT FROM true THEN
      RAISE EXCEPTION 'O perfil fiscal tem de estar activo para ser atribuído.'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION private.prevent_core_catalog_category_scope_conflict()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  IF NEW.applies_to IS DISTINCT FROM OLD.applies_to
     AND EXISTS (
       SELECT 1
       FROM public.core_catalog_items i
       WHERE i.workspace_id = OLD.workspace_id
         AND i.category_id = OLD.id
         AND i.item_type NOT IN (NEW.applies_to, 'both')
     ) THEN
    RAISE EXCEPTION 'A categoria está associada a artigos incompatíveis com o novo âmbito.'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.prevent_core_catalog_category_scope_conflict()
  FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER core_catalog_categories_validate_scope
BEFORE UPDATE OF applies_to ON public.core_catalog_categories
FOR EACH ROW EXECUTE FUNCTION private.prevent_core_catalog_category_scope_conflict();

COMMIT;

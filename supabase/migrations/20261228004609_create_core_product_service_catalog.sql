BEGIN;

CREATE TABLE public.core_catalog_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  applies_to text NOT NULL DEFAULT 'both'
    CHECK (applies_to IN ('product', 'service', 'both')),
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT core_catalog_categories_id_workspace_unique UNIQUE (id, workspace_id)
);
CREATE UNIQUE INDEX core_catalog_categories_name_scope_uidx
  ON public.core_catalog_categories (workspace_id, lower(btrim(name)), applies_to);
CREATE INDEX core_catalog_categories_workspace_active_idx
  ON public.core_catalog_categories (workspace_id, is_active);

CREATE TABLE public.core_units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  code text NOT NULL CHECK (char_length(btrim(code)) BETWEEN 1 AND 24),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
  dimension text CHECK (dimension IS NULL OR char_length(dimension) <= 80),
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT core_units_id_workspace_unique UNIQUE (id, workspace_id)
);
CREATE UNIQUE INDEX core_units_workspace_code_uidx
  ON public.core_units (workspace_id, lower(btrim(code)));
CREATE INDEX core_units_workspace_active_idx
  ON public.core_units (workspace_id, is_active, lower(name));

CREATE TABLE public.core_tax_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  code text NOT NULL CHECK (char_length(btrim(code)) BETWEEN 1 AND 32),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  country_code text NOT NULL CHECK (country_code ~ '^[A-Z]{2}$'),
  region text CHECK (region IS NULL OR char_length(region) <= 120),
  treatment text NOT NULL
    CHECK (treatment IN ('standard', 'reduced', 'zero', 'exempt', 'out_of_scope', 'reverse_charge', 'custom')),
  rate numeric(7,4) CHECK (rate IS NULL OR rate BETWEEN 0 AND 100),
  valid_from date,
  valid_until date,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT core_tax_profiles_id_workspace_unique UNIQUE (id, workspace_id),
  CONSTRAINT core_tax_profiles_validity_check
    CHECK (valid_from IS NULL OR valid_until IS NULL OR valid_until >= valid_from)
);
CREATE UNIQUE INDEX core_tax_profiles_workspace_code_period_uidx
  ON public.core_tax_profiles (workspace_id, lower(btrim(code)), COALESCE(valid_from, '-infinity'::date));
CREATE INDEX core_tax_profiles_workspace_active_idx
  ON public.core_tax_profiles (workspace_id, is_active, lower(name));

CREATE TABLE public.core_catalog_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  item_type text NOT NULL CHECK (item_type IN ('product', 'service')),
  reference text CHECK (reference IS NULL OR char_length(btrim(reference)) BETWEEN 1 AND 80),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 180),
  description text CHECK (description IS NULL OR char_length(description) <= 4000),
  category_id uuid,
  unit_id uuid NOT NULL,
  barcode text CHECK (barcode IS NULL OR char_length(btrim(barcode)) BETWEEN 1 AND 100),
  base_price numeric(14,4) CHECK (base_price IS NULL OR base_price >= 0),
  currency_code text,
  default_tax_profile_id uuid,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT core_catalog_items_id_workspace_unique UNIQUE (id, workspace_id),
  CONSTRAINT core_catalog_items_category_workspace_fk
    FOREIGN KEY (category_id, workspace_id)
    REFERENCES public.core_catalog_categories(id, workspace_id) ON DELETE RESTRICT,
  CONSTRAINT core_catalog_items_unit_workspace_fk
    FOREIGN KEY (unit_id, workspace_id)
    REFERENCES public.core_units(id, workspace_id) ON DELETE RESTRICT,
  CONSTRAINT core_catalog_items_tax_profile_workspace_fk
    FOREIGN KEY (default_tax_profile_id, workspace_id)
    REFERENCES public.core_tax_profiles(id, workspace_id) ON DELETE RESTRICT,
  CONSTRAINT core_catalog_items_currency_fk
    FOREIGN KEY (currency_code) REFERENCES public.finance_assets(code) ON DELETE RESTRICT,
  CONSTRAINT core_catalog_items_price_currency_check CHECK (
    (base_price IS NULL AND currency_code IS NULL)
    OR (base_price IS NOT NULL AND currency_code IS NOT NULL)
  )
);
CREATE UNIQUE INDEX core_catalog_items_workspace_reference_uidx
  ON public.core_catalog_items (workspace_id, lower(btrim(reference)))
  WHERE reference IS NOT NULL;
CREATE UNIQUE INDEX core_catalog_items_workspace_barcode_uidx
  ON public.core_catalog_items (workspace_id, btrim(barcode))
  WHERE barcode IS NOT NULL;
CREATE INDEX core_catalog_items_workspace_name_idx
  ON public.core_catalog_items (workspace_id, lower(name));
CREATE INDEX core_catalog_items_workspace_filters_idx
  ON public.core_catalog_items (workspace_id, item_type, is_active, category_id);

CREATE OR REPLACE FUNCTION private.validate_core_catalog_item_relations()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
DECLARE
  _applies_to text;
BEGIN
  IF NEW.category_id IS NOT NULL THEN
    SELECT c.applies_to INTO _applies_to
    FROM public.core_catalog_categories c
    WHERE c.id = NEW.category_id AND c.workspace_id = NEW.workspace_id;

    IF _applies_to IS NULL OR _applies_to NOT IN (NEW.item_type, 'both') THEN
      RAISE EXCEPTION 'A categoria não é compatível com o tipo de artigo.'
        USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.validate_core_catalog_item_relations()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER core_catalog_items_validate_relations
BEFORE INSERT OR UPDATE OF workspace_id, item_type, category_id
ON public.core_catalog_items
FOR EACH ROW EXECUTE FUNCTION private.validate_core_catalog_item_relations();

CREATE TRIGGER core_catalog_categories_set_updated_at
BEFORE UPDATE ON public.core_catalog_categories
FOR EACH ROW EXECUTE FUNCTION private.set_core_workspace_record_updated_at();
CREATE TRIGGER core_units_set_updated_at
BEFORE UPDATE ON public.core_units
FOR EACH ROW EXECUTE FUNCTION private.set_core_workspace_record_updated_at();
CREATE TRIGGER core_tax_profiles_set_updated_at
BEFORE UPDATE ON public.core_tax_profiles
FOR EACH ROW EXECUTE FUNCTION private.set_core_workspace_record_updated_at();
CREATE TRIGGER core_catalog_items_set_updated_at
BEFORE UPDATE ON public.core_catalog_items
FOR EACH ROW EXECUTE FUNCTION private.set_core_workspace_record_updated_at();

ALTER TABLE public.core_catalog_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.core_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.core_tax_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.core_catalog_items ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE
  public.core_catalog_categories, public.core_units,
  public.core_tax_profiles, public.core_catalog_items
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE
  public.core_catalog_categories, public.core_units,
  public.core_tax_profiles, public.core_catalog_items
TO authenticated;

GRANT INSERT (workspace_id, name, applies_to, is_active, created_by)
  ON public.core_catalog_categories TO authenticated;
GRANT UPDATE (name, applies_to, is_active)
  ON public.core_catalog_categories TO authenticated;

GRANT INSERT (workspace_id, code, name, dimension, is_active, created_by)
  ON public.core_units TO authenticated;
GRANT UPDATE (code, name, dimension, is_active)
  ON public.core_units TO authenticated;

GRANT INSERT (workspace_id, code, name, country_code, region, treatment, rate, valid_from, valid_until, is_active, created_by)
  ON public.core_tax_profiles TO authenticated;
GRANT UPDATE (code, name, country_code, region, treatment, rate, valid_from, valid_until, is_active)
  ON public.core_tax_profiles TO authenticated;

GRANT INSERT (workspace_id, item_type, reference, name, description, category_id, unit_id, barcode, base_price, currency_code, default_tax_profile_id, is_active, created_by)
  ON public.core_catalog_items TO authenticated;
GRANT UPDATE (item_type, reference, name, description, category_id, unit_id, barcode, base_price, currency_code, default_tax_profile_id, is_active)
  ON public.core_catalog_items TO authenticated;

CREATE POLICY core_catalog_categories_select_workspace
  ON public.core_catalog_categories FOR SELECT TO authenticated
  USING (private.workspace_can_read(workspace_id));
CREATE POLICY core_catalog_categories_insert_workspace
  ON public.core_catalog_categories FOR INSERT TO authenticated
  WITH CHECK (private.workspace_can_write(workspace_id) AND created_by = (SELECT auth.uid()));
CREATE POLICY core_catalog_categories_update_workspace
  ON public.core_catalog_categories FOR UPDATE TO authenticated
  USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));

CREATE POLICY core_units_select_workspace
  ON public.core_units FOR SELECT TO authenticated
  USING (private.workspace_can_read(workspace_id));
CREATE POLICY core_units_insert_workspace
  ON public.core_units FOR INSERT TO authenticated
  WITH CHECK (private.workspace_can_write(workspace_id) AND created_by = (SELECT auth.uid()));
CREATE POLICY core_units_update_workspace
  ON public.core_units FOR UPDATE TO authenticated
  USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));

CREATE POLICY core_tax_profiles_select_workspace
  ON public.core_tax_profiles FOR SELECT TO authenticated
  USING (private.workspace_can_read(workspace_id));
CREATE POLICY core_tax_profiles_insert_workspace
  ON public.core_tax_profiles FOR INSERT TO authenticated
  WITH CHECK (private.workspace_can_write(workspace_id) AND created_by = (SELECT auth.uid()));
CREATE POLICY core_tax_profiles_update_workspace
  ON public.core_tax_profiles FOR UPDATE TO authenticated
  USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));

CREATE POLICY core_catalog_items_select_workspace
  ON public.core_catalog_items FOR SELECT TO authenticated
  USING (private.workspace_can_read(workspace_id));
CREATE POLICY core_catalog_items_insert_workspace
  ON public.core_catalog_items FOR INSERT TO authenticated
  WITH CHECK (private.workspace_can_write(workspace_id) AND created_by = (SELECT auth.uid()));
CREATE POLICY core_catalog_items_update_workspace
  ON public.core_catalog_items FOR UPDATE TO authenticated
  USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));

DO $activity_triggers$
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
      'CREATE TRIGGER %I AFTER INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION private.track_workspace_core_functional_activity()',
      'fkt_core_activity_track', _table_name
    );
  END LOOP;
END;
$activity_triggers$;

COMMENT ON TABLE public.core_catalog_categories IS
  'Categorias configuráveis do catálogo transversal de produtos e serviços do FKT Core.';
COMMENT ON TABLE public.core_units IS
  'Unidades configuráveis por workspace para artigos do catálogo Core.';
COMMENT ON TABLE public.core_tax_profiles IS
  'Predefinições fiscais configuráveis por workspace; não determinam taxas legais nem calculam impostos.';
COMMENT ON TABLE public.core_catalog_items IS
  'Catálogo transversal de produtos e serviços do FKT Core; sem stock, compras ou faturação certificada.';

COMMIT;

-- FKT Inspect: supplier, product and receiving foundation.
-- Repository/CI only. Never apply remotely without explicit approval.
CREATE TABLE public.inspect_suppliers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 inspect_organisation_id uuid NOT NULL,
 establishment_id uuid NOT NULL,
 party_id uuid NULL,
 display_name text NOT NULL CHECK(length(btrim(display_name)) BETWEEN 2 AND 180),
 supplier_reference text NULL,
 status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive','archived')),
 notes text NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
 updated_at timestamptz NOT NULL DEFAULT now(),
 updated_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 UNIQUE(id,inspect_organisation_id,establishment_id),
 FOREIGN KEY(establishment_id,inspect_organisation_id)
  REFERENCES public.inspect_establishments(id,inspect_organisation_id) ON DELETE RESTRICT,
 FOREIGN KEY(party_id,inspect_organisation_id)
  REFERENCES public.inspect_parties(id,inspect_organisation_id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX inspect_suppliers_reference_unique ON public.inspect_suppliers(establishment_id,lower(btrim(supplier_reference)))
 WHERE supplier_reference IS NOT NULL AND btrim(supplier_reference)<>'';
CREATE INDEX inspect_suppliers_establishment_status_idx ON public.inspect_suppliers(inspect_organisation_id,establishment_id,status,display_name);

CREATE TABLE public.inspect_food_products (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 inspect_organisation_id uuid NOT NULL,
 establishment_id uuid NOT NULL,
 product_code text NULL,
 name text NOT NULL CHECK(length(btrim(name)) BETWEEN 2 AND 180),
 description text NULL,
 category text NULL,
 storage_condition_text text NULL,
 allergen_information text NULL,
 status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive','archived')),
 created_at timestamptz NOT NULL DEFAULT now(),
 created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
 updated_at timestamptz NOT NULL DEFAULT now(),
 updated_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 UNIQUE(id,inspect_organisation_id,establishment_id),
 FOREIGN KEY(establishment_id,inspect_organisation_id)
  REFERENCES public.inspect_establishments(id,inspect_organisation_id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX inspect_food_products_code_unique ON public.inspect_food_products(establishment_id,lower(btrim(product_code)))
 WHERE product_code IS NOT NULL AND btrim(product_code)<>'';
CREATE INDEX inspect_food_products_establishment_status_idx ON public.inspect_food_products(inspect_organisation_id,establishment_id,status,name);

CREATE TABLE public.inspect_receipts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 inspect_organisation_id uuid NOT NULL,
 establishment_id uuid NOT NULL,
 supplier_id uuid NOT NULL,
 received_at timestamptz NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 received_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
 delivery_reference text NULL,
 overall_status text NOT NULL DEFAULT 'pending_review'
  CHECK(overall_status IN ('accepted','partially_accepted','rejected','pending_review')),
 notes text NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
 updated_at timestamptz NOT NULL DEFAULT now(),
 updated_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 UNIQUE(id,inspect_organisation_id,establishment_id),
 FOREIGN KEY(establishment_id,inspect_organisation_id)
  REFERENCES public.inspect_establishments(id,inspect_organisation_id) ON DELETE RESTRICT,
 FOREIGN KEY(supplier_id,inspect_organisation_id,establishment_id)
  REFERENCES public.inspect_suppliers(id,inspect_organisation_id,establishment_id) ON DELETE RESTRICT
);
CREATE INDEX inspect_receipts_establishment_received_idx ON public.inspect_receipts(inspect_organisation_id,establishment_id,received_at DESC);

CREATE TABLE public.inspect_receipt_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 inspect_organisation_id uuid NOT NULL,
 establishment_id uuid NOT NULL,
 receipt_id uuid NOT NULL,
 food_product_id uuid NOT NULL,
 quantity numeric(12,3) NULL,
 unit_code text NULL,
 temperature_value numeric(12,4) NULL,
 temperature_unit text NULL,
 condition_status text NOT NULL DEFAULT 'pending' CHECK(condition_status IN ('accepted','rejected','pending')),
 rejection_reason text NULL,
 evidence_reference text NULL,
 notes text NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
 updated_at timestamptz NOT NULL DEFAULT now(),
 updated_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 UNIQUE(id,inspect_organisation_id,establishment_id),
 FOREIGN KEY(receipt_id,inspect_organisation_id,establishment_id)
  REFERENCES public.inspect_receipts(id,inspect_organisation_id,establishment_id) ON DELETE RESTRICT,
 FOREIGN KEY(food_product_id,inspect_organisation_id,establishment_id)
  REFERENCES public.inspect_food_products(id,inspect_organisation_id,establishment_id) ON DELETE RESTRICT,
 CHECK((quantity IS NULL)=(unit_code IS NULL)),
 CHECK(quantity IS NULL OR quantity>0),
 CHECK((temperature_value IS NULL)=(temperature_unit IS NULL)),
 CHECK(temperature_value IS NULL OR temperature_value BETWEEN -100 AND 200),
 CHECK(condition_status<>'rejected' OR length(btrim(coalesce(rejection_reason,'')))>0)
);
CREATE INDEX inspect_receipt_items_receipt_idx ON public.inspect_receipt_items(inspect_organisation_id,establishment_id,receipt_id);
CREATE INDEX inspect_receipt_items_product_idx ON public.inspect_receipt_items(inspect_organisation_id,establishment_id,food_product_id);

CREATE TRIGGER inspect_suppliers_actor_fields BEFORE INSERT OR UPDATE ON public.inspect_suppliers
 FOR EACH ROW EXECUTE FUNCTION private.inspect_set_actor_fields();
CREATE TRIGGER inspect_food_products_actor_fields BEFORE INSERT OR UPDATE ON public.inspect_food_products
 FOR EACH ROW EXECUTE FUNCTION private.inspect_set_actor_fields();
CREATE TRIGGER inspect_receipts_actor_fields BEFORE INSERT OR UPDATE ON public.inspect_receipts
 FOR EACH ROW EXECUTE FUNCTION private.inspect_set_actor_fields();
CREATE TRIGGER inspect_receipt_items_actor_fields BEFORE INSERT OR UPDATE ON public.inspect_receipt_items
 FOR EACH ROW EXECUTE FUNCTION private.inspect_set_actor_fields();

REVOKE ALL PRIVILEGES ON TABLE public.inspect_suppliers,public.inspect_food_products,public.inspect_receipts,public.inspect_receipt_items FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.inspect_suppliers,public.inspect_food_products,public.inspect_receipts,public.inspect_receipt_items TO authenticated;
GRANT INSERT(inspect_organisation_id,establishment_id,party_id,display_name,supplier_reference,notes) ON public.inspect_suppliers TO authenticated;
GRANT UPDATE(display_name,supplier_reference,status,notes) ON public.inspect_suppliers TO authenticated;
GRANT INSERT(inspect_organisation_id,establishment_id,product_code,name,description,category,storage_condition_text,allergen_information) ON public.inspect_food_products TO authenticated;
GRANT UPDATE(product_code,name,description,category,storage_condition_text,allergen_information,status) ON public.inspect_food_products TO authenticated;
GRANT INSERT(inspect_organisation_id,establishment_id,supplier_id,received_at,delivery_reference,notes) ON public.inspect_receipts TO authenticated;
GRANT UPDATE(notes) ON public.inspect_receipts TO authenticated;
GRANT INSERT(inspect_organisation_id,establishment_id,receipt_id,food_product_id,quantity,unit_code,temperature_value,temperature_unit,condition_status,rejection_reason,evidence_reference,notes) ON public.inspect_receipt_items TO authenticated;
GRANT UPDATE(quantity,unit_code,temperature_value,temperature_unit,condition_status,rejection_reason,evidence_reference,notes) ON public.inspect_receipt_items TO authenticated;

ALTER TABLE public.inspect_suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_food_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_receipt_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY inspect_suppliers_select ON public.inspect_suppliers FOR SELECT TO authenticated
 USING(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible','staff']::text[]));
CREATE POLICY inspect_suppliers_insert ON public.inspect_suppliers FOR INSERT TO authenticated
 WITH CHECK(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager']::text[]));
CREATE POLICY inspect_suppliers_update ON public.inspect_suppliers FOR UPDATE TO authenticated
 USING(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager']::text[]))
 WITH CHECK(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager']::text[]));

CREATE POLICY inspect_food_products_select ON public.inspect_food_products FOR SELECT TO authenticated
 USING(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible','staff']::text[]));
CREATE POLICY inspect_food_products_insert ON public.inspect_food_products FOR INSERT TO authenticated
 WITH CHECK(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager']::text[]));
CREATE POLICY inspect_food_products_update ON public.inspect_food_products FOR UPDATE TO authenticated
 USING(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager']::text[]))
 WITH CHECK(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager']::text[]));

CREATE POLICY inspect_receipts_select ON public.inspect_receipts FOR SELECT TO authenticated
 USING(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible','staff']::text[]));
CREATE POLICY inspect_receipts_insert ON public.inspect_receipts FOR INSERT TO authenticated
 WITH CHECK(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible']::text[]));
CREATE POLICY inspect_receipts_update ON public.inspect_receipts FOR UPDATE TO authenticated
 USING(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible']::text[]))
 WITH CHECK(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible']::text[]));

CREATE POLICY inspect_receipt_items_select ON public.inspect_receipt_items FOR SELECT TO authenticated
 USING(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible','staff']::text[]));
CREATE POLICY inspect_receipt_items_insert ON public.inspect_receipt_items FOR INSERT TO authenticated
 WITH CHECK(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible']::text[])
  AND EXISTS(SELECT 1 FROM public.inspect_receipts r WHERE r.id=receipt_id
   AND r.inspect_organisation_id=inspect_receipt_items.inspect_organisation_id
   AND r.establishment_id=inspect_receipt_items.establishment_id AND r.overall_status='pending_review'));
CREATE POLICY inspect_receipt_items_update ON public.inspect_receipt_items FOR UPDATE TO authenticated
 USING(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible']::text[])
  AND EXISTS(SELECT 1 FROM public.inspect_receipts r WHERE r.id=receipt_id
   AND r.inspect_organisation_id=inspect_receipt_items.inspect_organisation_id
   AND r.establishment_id=inspect_receipt_items.establishment_id AND r.overall_status='pending_review'))
 WITH CHECK(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible']::text[])
  AND EXISTS(SELECT 1 FROM public.inspect_receipts r WHERE r.id=receipt_id
   AND r.inspect_organisation_id=inspect_receipt_items.inspect_organisation_id
   AND r.establishment_id=inspect_receipt_items.establishment_id AND r.overall_status='pending_review'));

COMMENT ON TABLE public.inspect_suppliers IS 'Fornecedores associados a um estabelecimento Inspect; sem gestão comercial de compras.';
COMMENT ON TABLE public.inspect_food_products IS 'Catálogo operacional de produtos alimentares; não substitui rotulagem ou documentação do fornecedor.';
COMMENT ON TABLE public.inspect_receipts IS 'Cabeçalho de recepção alimentar com autoria e estado agregado.';
COMMENT ON TABLE public.inspect_receipt_items IS 'Linhas de recepção; aceitação/rejeição individual, medições opcionais e evidência referenciada.';

-- Serialize line creation against receipt finalisation. The same header row is
-- locked by inspect_finalize_receipt(), so an insert either precedes the final
-- snapshot or observes the committed final state and is rejected.
CREATE OR REPLACE FUNCTION private.inspect_guard_receipt_item_draft()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE r public.inspect_receipts%ROWTYPE;
BEGIN
 SELECT * INTO r FROM public.inspect_receipts
 WHERE id=NEW.receipt_id
  AND inspect_organisation_id=NEW.inspect_organisation_id
  AND establishment_id=NEW.establishment_id
 FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Recepção não encontrada' USING ERRCODE='P0002'; END IF;
 IF NOT private.inspect_has_active_establishment_role(
  r.inspect_organisation_id,r.establishment_id,ARRAY['manager','haccp_responsible']::text[]
 ) THEN RAISE EXCEPTION 'Sem competência para alterar linhas da recepção' USING ERRCODE='42501'; END IF;
 IF r.overall_status<>'pending_review' THEN
  RAISE EXCEPTION 'Não é possível adicionar linhas a uma recepção finalizada' USING ERRCODE='check_violation';
 END IF;
 RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_guard_receipt_item_draft() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER inspect_receipt_items_draft_guard BEFORE INSERT ON public.inspect_receipt_items
 FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_receipt_item_draft();

-- FKT Inspect: supplier lots, receipt links and internal transformations.
-- This migration depends on 20261129190000 receiving foundation.
-- Repository/CI only; do not apply remotely without explicit approval.

CREATE TABLE public.inspect_lots (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 inspect_organisation_id uuid NOT NULL,
 establishment_id uuid NOT NULL,
 food_product_id uuid NOT NULL,
 internal_lot_code text NOT NULL CHECK(length(btrim(internal_lot_code)) BETWEEN 1 AND 100),
 supplier_lot_code text NULL,
 origin_type text NOT NULL CHECK(origin_type IN ('supplier','internal_preparation','transformation')),
 supplier_id uuid NULL,
 received_on date NULL,
 prepared_at timestamptz NULL,
 expiry_date date NULL,
 status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','blocked','consumed','discarded','recalled')),
 quantity numeric(12,3) NULL,
 unit_code text NULL,
 notes text NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
 updated_at timestamptz NOT NULL DEFAULT now(),
 updated_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 UNIQUE(id,inspect_organisation_id,establishment_id),
 UNIQUE(establishment_id,internal_lot_code),
 FOREIGN KEY(establishment_id,inspect_organisation_id)
  REFERENCES public.inspect_establishments(id,inspect_organisation_id) ON DELETE RESTRICT,
 FOREIGN KEY(food_product_id,inspect_organisation_id,establishment_id)
  REFERENCES public.inspect_food_products(id,inspect_organisation_id,establishment_id) ON DELETE RESTRICT,
 FOREIGN KEY(supplier_id,inspect_organisation_id,establishment_id)
  REFERENCES public.inspect_suppliers(id,inspect_organisation_id,establishment_id) ON DELETE RESTRICT,
 CHECK((quantity IS NULL)=(unit_code IS NULL)),
 CHECK(quantity IS NULL OR quantity>0),
 CHECK((origin_type='supplier' AND supplier_id IS NOT NULL AND received_on IS NOT NULL)
    OR (origin_type IN ('internal_preparation','transformation') AND supplier_id IS NULL))
);
CREATE INDEX inspect_lots_product_status_idx
 ON public.inspect_lots(inspect_organisation_id,establishment_id,food_product_id,status);
CREATE INDEX inspect_lots_supplier_lot_idx
 ON public.inspect_lots(inspect_organisation_id,establishment_id,supplier_id,supplier_lot_code)
 WHERE supplier_lot_code IS NOT NULL;

CREATE TABLE public.inspect_lot_receipt_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 inspect_organisation_id uuid NOT NULL,
 establishment_id uuid NOT NULL,
 lot_id uuid NOT NULL,
 receipt_item_id uuid NOT NULL,
 quantity numeric(12,3) NULL,
 unit_code text NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
 UNIQUE(lot_id,receipt_item_id),
 FOREIGN KEY(lot_id,inspect_organisation_id,establishment_id)
  REFERENCES public.inspect_lots(id,inspect_organisation_id,establishment_id) ON DELETE RESTRICT,
 FOREIGN KEY(receipt_item_id,inspect_organisation_id,establishment_id)
  REFERENCES public.inspect_receipt_items(id,inspect_organisation_id,establishment_id) ON DELETE RESTRICT,
 CHECK((quantity IS NULL)=(unit_code IS NULL)),
 CHECK(quantity IS NULL OR quantity>0)
);
CREATE INDEX inspect_lot_receipt_items_item_idx
 ON public.inspect_lot_receipt_items(inspect_organisation_id,establishment_id,receipt_item_id);

CREATE TABLE public.inspect_lot_transformations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 inspect_organisation_id uuid NOT NULL,
 establishment_id uuid NOT NULL,
 output_lot_id uuid NOT NULL,
 performed_at timestamptz NOT NULL,
 performed_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
 description text NOT NULL CHECK(length(btrim(description)) BETWEEN 3 AND 2000),
 procedure_reference text NULL,
 procedure_version text NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
 UNIQUE(id,inspect_organisation_id,establishment_id),
 UNIQUE(output_lot_id),
 FOREIGN KEY(output_lot_id,inspect_organisation_id,establishment_id)
  REFERENCES public.inspect_lots(id,inspect_organisation_id,establishment_id) ON DELETE RESTRICT
);
CREATE TABLE public.inspect_lot_transformation_inputs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 inspect_organisation_id uuid NOT NULL,
 establishment_id uuid NOT NULL,
 transformation_id uuid NOT NULL,
 input_lot_id uuid NOT NULL,
 quantity numeric(12,3) NULL,
 unit_code text NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
 UNIQUE(transformation_id,input_lot_id),
 FOREIGN KEY(transformation_id,inspect_organisation_id,establishment_id)
  REFERENCES public.inspect_lot_transformations(id,inspect_organisation_id,establishment_id) ON DELETE RESTRICT,
 FOREIGN KEY(input_lot_id,inspect_organisation_id,establishment_id)
  REFERENCES public.inspect_lots(id,inspect_organisation_id,establishment_id) ON DELETE RESTRICT,
 CHECK((quantity IS NULL)=(unit_code IS NULL)),
 CHECK(quantity IS NULL OR quantity>0)
);
CREATE INDEX inspect_lot_transformation_inputs_lot_idx
 ON public.inspect_lot_transformation_inputs(inspect_organisation_id,establishment_id,input_lot_id);

CREATE TABLE public.inspect_lot_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 inspect_organisation_id uuid NOT NULL,
 establishment_id uuid NOT NULL,
 lot_id uuid NOT NULL,
 event_type text NOT NULL CHECK(event_type IN ('created','status_changed','receipt_linked','transformation_recorded','transformation_input_linked')),
 event_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 payload jsonb NOT NULL DEFAULT '{}'::jsonb,
 FOREIGN KEY(lot_id,inspect_organisation_id,establishment_id)
  REFERENCES public.inspect_lots(id,inspect_organisation_id,establishment_id) ON DELETE RESTRICT
);
CREATE INDEX inspect_lot_events_history_idx
 ON public.inspect_lot_events(inspect_organisation_id,establishment_id,lot_id,event_at DESC);

CREATE TRIGGER inspect_lots_actor_fields BEFORE INSERT OR UPDATE ON public.inspect_lots
 FOR EACH ROW EXECUTE FUNCTION private.inspect_set_actor_fields();

ALTER TABLE public.inspect_lots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_lot_receipt_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_lot_transformations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_lot_transformation_inputs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_lot_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE public.inspect_lots,public.inspect_lot_receipt_items,
 public.inspect_lot_transformations,public.inspect_lot_transformation_inputs,public.inspect_lot_events
 FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.inspect_lots,public.inspect_lot_receipt_items,
 public.inspect_lot_transformations,public.inspect_lot_transformation_inputs,public.inspect_lot_events
 TO authenticated;
GRANT INSERT(inspect_organisation_id,establishment_id,food_product_id,internal_lot_code,supplier_lot_code,
 origin_type,supplier_id,received_on,prepared_at,expiry_date,quantity,unit_code,notes)
 ON public.inspect_lots TO authenticated;
GRANT UPDATE(status,notes) ON public.inspect_lots TO authenticated;
GRANT INSERT(inspect_organisation_id,establishment_id,lot_id,receipt_item_id,quantity,unit_code)
 ON public.inspect_lot_receipt_items TO authenticated;
GRANT INSERT(inspect_organisation_id,establishment_id,output_lot_id,performed_at,performed_by,
 description,procedure_reference,procedure_version)
 ON public.inspect_lot_transformations TO authenticated;
GRANT INSERT(inspect_organisation_id,establishment_id,transformation_id,input_lot_id,quantity,unit_code)
 ON public.inspect_lot_transformation_inputs TO authenticated;

CREATE POLICY inspect_lots_select ON public.inspect_lots FOR SELECT TO authenticated
 USING(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible','staff']::text[]));
CREATE POLICY inspect_lots_insert ON public.inspect_lots FOR INSERT TO authenticated
 WITH CHECK(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible']::text[]));
CREATE POLICY inspect_lots_update ON public.inspect_lots FOR UPDATE TO authenticated
 USING(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible']::text[]))
 WITH CHECK(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible']::text[]));

CREATE POLICY inspect_lot_receipt_items_select ON public.inspect_lot_receipt_items FOR SELECT TO authenticated
 USING(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible','staff']::text[]));
CREATE POLICY inspect_lot_receipt_items_insert ON public.inspect_lot_receipt_items FOR INSERT TO authenticated
 WITH CHECK(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible']::text[]));

CREATE POLICY inspect_lot_transformations_select ON public.inspect_lot_transformations FOR SELECT TO authenticated
 USING(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible','staff']::text[]));
CREATE POLICY inspect_lot_transformations_insert ON public.inspect_lot_transformations FOR INSERT TO authenticated
 WITH CHECK(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible']::text[]));
CREATE POLICY inspect_lot_transformation_inputs_select ON public.inspect_lot_transformation_inputs FOR SELECT TO authenticated
 USING(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible','staff']::text[]));
CREATE POLICY inspect_lot_transformation_inputs_insert ON public.inspect_lot_transformation_inputs FOR INSERT TO authenticated
 WITH CHECK(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible']::text[]));
CREATE POLICY inspect_lot_events_select ON public.inspect_lot_events FOR SELECT TO authenticated
 USING(private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible','staff']::text[]));

CREATE OR REPLACE FUNCTION private.inspect_validate_lot_receipt_link()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=''
AS $function$
DECLARE l public.inspect_lots%ROWTYPE; ri public.inspect_receipt_items%ROWTYPE; r public.inspect_receipts%ROWTYPE;
BEGIN
 SELECT * INTO l FROM public.inspect_lots WHERE id=NEW.lot_id
  AND inspect_organisation_id=NEW.inspect_organisation_id AND establishment_id=NEW.establishment_id;
 SELECT * INTO ri FROM public.inspect_receipt_items WHERE id=NEW.receipt_item_id
  AND inspect_organisation_id=NEW.inspect_organisation_id AND establishment_id=NEW.establishment_id;
 SELECT * INTO r FROM public.inspect_receipts WHERE id=ri.receipt_id
  AND inspect_organisation_id=ri.inspect_organisation_id AND establishment_id=ri.establishment_id;
 IF l.origin_type<>'supplier' OR l.food_product_id<>ri.food_product_id
  OR l.supplier_id<>r.supplier_id OR ri.condition_status<>'accepted'
  OR r.overall_status NOT IN ('accepted','partially_accepted') THEN
  RAISE EXCEPTION 'O lote tem de corresponder a produto e fornecedor de uma linha aceite numa recepção finalizada'
   USING ERRCODE='check_violation';
 END IF;
 RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_validate_lot_receipt_link() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER inspect_lot_receipt_link_validate BEFORE INSERT ON public.inspect_lot_receipt_items
 FOR EACH ROW EXECUTE FUNCTION private.inspect_validate_lot_receipt_link();

CREATE OR REPLACE FUNCTION private.inspect_validate_lot_transformation()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=''
AS $function$
DECLARE t public.inspect_lot_transformations%ROWTYPE; output_lot public.inspect_lots%ROWTYPE; input_lot public.inspect_lots%ROWTYPE;
BEGIN
 SELECT * INTO t FROM public.inspect_lot_transformations WHERE id=NEW.transformation_id
  AND inspect_organisation_id=NEW.inspect_organisation_id AND establishment_id=NEW.establishment_id;
 SELECT * INTO output_lot FROM public.inspect_lots WHERE id=t.output_lot_id
  AND inspect_organisation_id=t.inspect_organisation_id AND establishment_id=t.establishment_id;
 SELECT * INTO input_lot FROM public.inspect_lots WHERE id=NEW.input_lot_id
  AND inspect_organisation_id=NEW.inspect_organisation_id AND establishment_id=NEW.establishment_id;
 IF t.output_lot_id=NEW.input_lot_id OR output_lot.origin_type NOT IN ('internal_preparation','transformation')
  OR output_lot.food_product_id IS NULL OR input_lot.status<>'active' THEN
  RAISE EXCEPTION 'Transformação exige lote interno de saída diferente dos lotes de entrada'
   USING ERRCODE='check_violation';
 END IF;
 RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_validate_lot_transformation() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER inspect_lot_transformation_input_validate BEFORE INSERT ON public.inspect_lot_transformation_inputs
 FOR EACH ROW EXECUTE FUNCTION private.inspect_validate_lot_transformation();

CREATE OR REPLACE FUNCTION private.inspect_log_lot_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE v_actor uuid:=auth.uid(); v_type text; v_payload jsonb;
BEGIN
 IF v_actor IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501'; END IF;
 IF TG_TABLE_NAME='inspect_lots' THEN
  IF TG_OP='INSERT' THEN v_type:='created'; v_payload:=jsonb_build_object('internal_lot_code',NEW.internal_lot_code,'origin_type',NEW.origin_type,'food_product_id',NEW.food_product_id,'expiry_date',NEW.expiry_date);
  ELSE v_type:='status_changed'; v_payload:=jsonb_build_object('old_status',OLD.status,'new_status',NEW.status,'notes',NEW.notes); END IF;
  INSERT INTO public.inspect_lot_events(inspect_organisation_id,establishment_id,lot_id,event_type,actor_id,payload)
  VALUES(NEW.inspect_organisation_id,NEW.establishment_id,NEW.id,v_type,v_actor,v_payload);
 ELSIF TG_TABLE_NAME='inspect_lot_receipt_items' THEN
  INSERT INTO public.inspect_lot_events(inspect_organisation_id,establishment_id,lot_id,event_type,actor_id,payload)
  VALUES(NEW.inspect_organisation_id,NEW.establishment_id,NEW.lot_id,'receipt_linked',v_actor,
   jsonb_build_object('receipt_item_id',NEW.receipt_item_id,'quantity',NEW.quantity,'unit_code',NEW.unit_code));
 ELSIF TG_TABLE_NAME='inspect_lot_transformations' THEN
  INSERT INTO public.inspect_lot_events(inspect_organisation_id,establishment_id,lot_id,event_type,actor_id,payload)
  VALUES(NEW.inspect_organisation_id,NEW.establishment_id,NEW.output_lot_id,'transformation_recorded',v_actor,
   jsonb_build_object('transformation_id',NEW.id,'performed_at',NEW.performed_at,'description',NEW.description,
    'procedure_reference',NEW.procedure_reference,'procedure_version',NEW.procedure_version));
 ELSE
  INSERT INTO public.inspect_lot_events(inspect_organisation_id,establishment_id,lot_id,event_type,actor_id,payload)
  SELECT NEW.inspect_organisation_id,NEW.establishment_id,t.output_lot_id,'transformation_input_linked',v_actor,
   jsonb_build_object('transformation_id',NEW.transformation_id,'input_lot_id',NEW.input_lot_id,
    'quantity',NEW.quantity,'unit_code',NEW.unit_code)
  FROM public.inspect_lot_transformations t
  WHERE t.id=NEW.transformation_id
   AND t.inspect_organisation_id=NEW.inspect_organisation_id
   AND t.establishment_id=NEW.establishment_id;
 END IF;
 RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_log_lot_event() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER inspect_lots_created_event AFTER INSERT ON public.inspect_lots
 FOR EACH ROW EXECUTE FUNCTION private.inspect_log_lot_event();
CREATE TRIGGER inspect_lots_status_event AFTER UPDATE OF status ON public.inspect_lots
 FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status)
 EXECUTE FUNCTION private.inspect_log_lot_event();
CREATE TRIGGER inspect_lot_receipt_link_event AFTER INSERT ON public.inspect_lot_receipt_items
 FOR EACH ROW EXECUTE FUNCTION private.inspect_log_lot_event();
CREATE TRIGGER inspect_lot_transformation_event AFTER INSERT ON public.inspect_lot_transformations
 FOR EACH ROW EXECUTE FUNCTION private.inspect_log_lot_event();

CREATE OR REPLACE FUNCTION private.inspect_guard_lot_event()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog
AS $function$
BEGIN RAISE EXCEPTION 'O histórico de lotes é imutável' USING ERRCODE='check_violation'; END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_guard_lot_event() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER inspect_lot_events_immutable BEFORE UPDATE OR DELETE ON public.inspect_lot_events
 FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_lot_event();

COMMENT ON TABLE public.inspect_lots IS 'Lotes alimentares de origem externa ou derivados de preparação/transformação; não representa stock comercial.';
COMMENT ON TABLE public.inspect_lot_receipt_items IS 'Relação N:M entre lotes externos e linhas de recepção aceites.';
COMMENT ON TABLE public.inspect_lot_transformations IS 'Registo de preparação/transformação que origina um lote interno.';
COMMENT ON TABLE public.inspect_lot_transformation_inputs IS 'Relação N:M entre lotes de entrada e uma transformação.';
COMMENT ON TABLE public.inspect_lot_events IS 'Histórico append-only de criação, ligação a recepção, transformação e alteração de estado do lote.';

CREATE TRIGGER inspect_lot_transformation_input_event AFTER INSERT ON public.inspect_lot_transformation_inputs
 FOR EACH ROW EXECUTE FUNCTION private.inspect_log_lot_event();

-- Validate output lot at transformation creation, not only when inputs are added.
CREATE OR REPLACE FUNCTION private.inspect_validate_transformation_output()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=''
AS $function$
DECLARE l public.inspect_lots%ROWTYPE;
BEGIN
 SELECT * INTO l FROM public.inspect_lots
 WHERE id=NEW.output_lot_id
  AND inspect_organisation_id=NEW.inspect_organisation_id
  AND establishment_id=NEW.establishment_id;
 IF NOT FOUND OR l.origin_type NOT IN ('internal_preparation','transformation') THEN
  RAISE EXCEPTION 'Uma transformação exige um lote interno de saída' USING ERRCODE='check_violation';
 END IF;
 RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_validate_transformation_output() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER inspect_lot_transformation_output_validate BEFORE INSERT ON public.inspect_lot_transformations
 FOR EACH ROW EXECUTE FUNCTION private.inspect_validate_transformation_output();

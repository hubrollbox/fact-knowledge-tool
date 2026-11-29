-- Preserve read-only audit access to immutable receiving and lot history
-- when an organisation or establishment is inactive/suspended.
-- Operational writes remain bound to active lifecycle state.
DO $$
DECLARE t text; p text;
BEGIN
 FOREACH t IN ARRAY ARRAY[
  'inspect_receipts','inspect_receipt_items','inspect_receipt_events',
  'inspect_lots','inspect_lot_receipt_items','inspect_lot_transformations',
  'inspect_lot_transformation_inputs','inspect_lot_events','inspect_lot_openings'
 ] LOOP
  p:=t||'_select';
  EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I',p,t);
 END LOOP;
END $$;

CREATE POLICY inspect_receipts_select ON public.inspect_receipts
 FOR SELECT TO authenticated USING (
  private.inspect_can_read_establishment_history(inspect_organisation_id,establishment_id)
  OR private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,
   ARRAY['manager','haccp_responsible','staff']::text[])
 );
CREATE POLICY inspect_receipt_items_select ON public.inspect_receipt_items
 FOR SELECT TO authenticated USING (
  private.inspect_can_read_establishment_history(inspect_organisation_id,establishment_id)
  OR private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,
   ARRAY['manager','haccp_responsible','staff']::text[])
 );
CREATE POLICY inspect_receipt_events_select ON public.inspect_receipt_events
 FOR SELECT TO authenticated USING (
  private.inspect_can_read_establishment_history(inspect_organisation_id,establishment_id)
  OR private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,
   ARRAY['manager','haccp_responsible','staff']::text[])
 );
CREATE POLICY inspect_lots_select ON public.inspect_lots
 FOR SELECT TO authenticated USING (
  private.inspect_can_read_establishment_history(inspect_organisation_id,establishment_id)
  OR private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,
   ARRAY['manager','haccp_responsible','staff']::text[])
 );
CREATE POLICY inspect_lot_receipt_items_select ON public.inspect_lot_receipt_items
 FOR SELECT TO authenticated USING (
  private.inspect_can_read_establishment_history(inspect_organisation_id,establishment_id)
  OR private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,
   ARRAY['manager','haccp_responsible','staff']::text[])
 );
CREATE POLICY inspect_lot_transformations_select ON public.inspect_lot_transformations
 FOR SELECT TO authenticated USING (
  private.inspect_can_read_establishment_history(inspect_organisation_id,establishment_id)
  OR private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,
   ARRAY['manager','haccp_responsible','staff']::text[])
 );
CREATE POLICY inspect_lot_transformation_inputs_select ON public.inspect_lot_transformation_inputs
 FOR SELECT TO authenticated USING (
  private.inspect_can_read_establishment_history(inspect_organisation_id,establishment_id)
  OR private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,
   ARRAY['manager','haccp_responsible','staff']::text[])
 );
CREATE POLICY inspect_lot_events_select ON public.inspect_lot_events
 FOR SELECT TO authenticated USING (
  private.inspect_can_read_establishment_history(inspect_organisation_id,establishment_id)
  OR private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,
   ARRAY['manager','haccp_responsible','staff']::text[])
 );
CREATE POLICY inspect_lot_openings_select ON public.inspect_lot_openings
 FOR SELECT TO authenticated USING (
  private.inspect_can_read_establishment_history(inspect_organisation_id,establishment_id)
  OR private.inspect_has_active_establishment_role(inspect_organisation_id,establishment_id,
   ARRAY['manager','haccp_responsible','staff']::text[])
 );

COMMENT ON POLICY inspect_receipt_events_select ON public.inspect_receipt_events IS
 'Gestão mantém leitura histórica após suspensão; acesso operacional exige estabelecimento activo.';
COMMENT ON POLICY inspect_lot_events_select ON public.inspect_lot_events IS
 'Gestão mantém leitura histórica após suspensão; acesso operacional exige estabelecimento activo.';

-- FKT Inspect: transactional receipt finalisation and append-only event history.
-- Repository/CI only. Do not apply to remote Supabase without explicit approval.

ALTER TABLE public.inspect_receipts
 ADD COLUMN finalized_at timestamptz NULL,
 ADD COLUMN finalized_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 ADD CONSTRAINT inspect_receipts_finalization_pair_check
 CHECK ((finalized_at IS NULL) = (finalized_by IS NULL)),
 ADD CONSTRAINT inspect_receipts_finalized_status_check
 CHECK ((overall_status='pending_review') = (finalized_at IS NULL));

CREATE TABLE public.inspect_receipt_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 inspect_organisation_id uuid NOT NULL,
 establishment_id uuid NOT NULL,
 receipt_id uuid NOT NULL,
 event_type text NOT NULL CHECK(event_type IN ('created','finalized')),
 event_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 payload jsonb NOT NULL DEFAULT '{}'::jsonb,
 FOREIGN KEY(receipt_id,inspect_organisation_id,establishment_id)
  REFERENCES public.inspect_receipts(id,inspect_organisation_id,establishment_id) ON DELETE RESTRICT,
 UNIQUE(receipt_id,event_type)
);
CREATE INDEX inspect_receipt_events_receipt_idx
 ON public.inspect_receipt_events(inspect_organisation_id,establishment_id,receipt_id,event_at);

ALTER TABLE public.inspect_receipt_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.inspect_receipt_events FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.inspect_receipt_events TO authenticated;
CREATE POLICY inspect_receipt_events_select ON public.inspect_receipt_events
 FOR SELECT TO authenticated
 USING(private.inspect_has_active_establishment_role(
  inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible','staff']::text[]
 ));

CREATE OR REPLACE FUNCTION private.inspect_guard_receipt_update()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog
AS $function$
BEGIN
 IF OLD.overall_status <> 'pending_review'
   OR NEW.overall_status NOT IN ('accepted','partially_accepted','rejected')
   OR (to_jsonb(NEW) - ARRAY['overall_status','finalized_at','finalized_by','updated_at','updated_by'])
      IS DISTINCT FROM
      (to_jsonb(OLD) - ARRAY['overall_status','finalized_at','finalized_by','updated_at','updated_by'])
   OR NEW.finalized_at IS NULL OR NEW.finalized_by IS NULL THEN
  RAISE EXCEPTION 'A recepção finalizada é imutável; use o fluxo de correcção auditada'
   USING ERRCODE='check_violation';
 END IF;
 RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_guard_receipt_update() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER inspect_receipts_state_guard BEFORE UPDATE ON public.inspect_receipts
 FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_receipt_update();

CREATE OR REPLACE FUNCTION private.inspect_log_receipt_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE v_actor uuid:=auth.uid(); v_event text; v_payload jsonb;
BEGIN
 IF v_actor IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501'; END IF;
 IF TG_OP='INSERT' THEN
  v_event:='created';
  v_payload:=jsonb_build_object('supplier_id',NEW.supplier_id,'received_at',NEW.received_at,
    'delivery_reference',NEW.delivery_reference);
 ELSE
  v_event:='finalized';
  SELECT jsonb_build_object(
   'overall_status',NEW.overall_status,
   'items',coalesce(jsonb_agg(jsonb_build_object(
     'receipt_item_id',ri.id,
     'food_product_id',ri.food_product_id,
     'product_name',fp.name,
     'quantity',ri.quantity,
     'unit_code',ri.unit_code,
     'temperature_value',ri.temperature_value,
     'temperature_unit',ri.temperature_unit,
     'condition_status',ri.condition_status,
     'rejection_reason',ri.rejection_reason,
     'evidence_reference',ri.evidence_reference,
     'notes',ri.notes
   ) ORDER BY ri.created_at,ri.id),'[]'::jsonb),
   'accepted_items',count(*) FILTER(WHERE ri.condition_status='accepted'),
   'rejected_items',count(*) FILTER(WHERE ri.condition_status='rejected'),
   'total_items',count(ri.id)
  ) INTO v_payload
  FROM public.inspect_receipt_items ri
  JOIN public.inspect_food_products fp
    ON fp.id=ri.food_product_id
   AND fp.inspect_organisation_id=ri.inspect_organisation_id
   AND fp.establishment_id=ri.establishment_id
  WHERE ri.receipt_id=NEW.id
    AND ri.inspect_organisation_id=NEW.inspect_organisation_id
    AND ri.establishment_id=NEW.establishment_id;
 END IF;
 INSERT INTO public.inspect_receipt_events(
  inspect_organisation_id,establishment_id,receipt_id,event_type,actor_id,payload
 ) VALUES(NEW.inspect_organisation_id,NEW.establishment_id,NEW.id,v_event,v_actor,v_payload);
 RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_log_receipt_event() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER inspect_receipts_event_log AFTER INSERT OR UPDATE OF overall_status ON public.inspect_receipts
 FOR EACH ROW EXECUTE FUNCTION private.inspect_log_receipt_event();

CREATE OR REPLACE FUNCTION private.inspect_guard_receipt_event()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog
AS $function$
BEGIN
 RAISE EXCEPTION 'O histórico de recepções é imutável' USING ERRCODE='check_violation';
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_guard_receipt_event() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER inspect_receipt_events_immutable BEFORE UPDATE OR DELETE ON public.inspect_receipt_events
 FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_receipt_event();

-- All receipt state changes are performed by this transaction.
CREATE OR REPLACE FUNCTION public.inspect_finalize_receipt(_receipt_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE r public.inspect_receipts%ROWTYPE; v_total integer; v_accepted integer; v_rejected integer; v_status text;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501'; END IF;
 SELECT * INTO r FROM public.inspect_receipts WHERE id=_receipt_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Recepção não encontrada' USING ERRCODE='P0002'; END IF;
 IF NOT private.inspect_has_active_establishment_role(
  r.inspect_organisation_id,r.establishment_id,ARRAY['manager','haccp_responsible']::text[]
 ) THEN RAISE EXCEPTION 'Sem competência para finalizar esta recepção' USING ERRCODE='42501'; END IF;
 IF r.overall_status<>'pending_review' THEN
  RAISE EXCEPTION 'A recepção já foi finalizada' USING ERRCODE='check_violation';
 END IF;
 SELECT count(*),count(*) FILTER(WHERE condition_status='accepted'),
  count(*) FILTER(WHERE condition_status='rejected')
 INTO v_total,v_accepted,v_rejected
 FROM public.inspect_receipt_items WHERE receipt_id=r.id
  AND inspect_organisation_id=r.inspect_organisation_id AND establishment_id=r.establishment_id;
 IF v_total=0 OR v_accepted+v_rejected<>v_total THEN
  RAISE EXCEPTION 'Registe e classifique todas as linhas antes de finalizar' USING ERRCODE='check_violation';
 END IF;
 v_status:=CASE WHEN v_accepted=v_total THEN 'accepted'
  WHEN v_rejected=v_total THEN 'rejected' ELSE 'partially_accepted' END;
 UPDATE public.inspect_receipts SET overall_status=v_status,
  finalized_at=clock_timestamp(),finalized_by=auth.uid()
 WHERE id=r.id;
 RETURN v_status;
END;
$function$;
REVOKE ALL ON FUNCTION public.inspect_finalize_receipt(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_finalize_receipt(uuid) TO authenticated;

-- Draft line edits are no longer available once the header is finalised;
-- the existing pending-only RLS policy remains an additional guard.
REVOKE UPDATE ON public.inspect_receipts FROM authenticated;
REVOKE UPDATE (notes) ON public.inspect_receipts FROM authenticated;
REVOKE UPDATE ON public.inspect_receipt_items FROM authenticated;
REVOKE UPDATE (quantity,unit_code,temperature_value,temperature_unit,condition_status,rejection_reason,evidence_reference,notes)
 ON public.inspect_receipt_items FROM authenticated;

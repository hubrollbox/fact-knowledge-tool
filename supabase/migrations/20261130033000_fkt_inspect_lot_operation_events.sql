-- FKT Inspect: append-only operational events for food lots.
-- Does not maintain stock balances or change lot quantities/status.
-- Transfer is intentionally excluded until location/cross-establishment semantics are modelled.

ALTER TABLE public.inspect_lot_events
 DROP CONSTRAINT IF EXISTS inspect_lot_events_event_type_check;

ALTER TABLE public.inspect_lot_events
 ADD CONSTRAINT inspect_lot_events_event_type_check
 CHECK(event_type IN (
  'created','status_changed','receipt_linked','transformation_recorded',
  'transformation_input_linked','used','returned','discarded'
 ));

CREATE OR REPLACE FUNCTION public.inspect_record_lot_operation(
 _lot_id uuid,
 _event_type text,
 _reason text,
 _quantity numeric DEFAULT NULL,
 _unit_code text DEFAULT NULL,
 _reference text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=''
AS $function$
DECLARE
 v_actor uuid:=auth.uid();
 v_lot public.inspect_lots%ROWTYPE;
 v_event_id uuid;
 v_allowed_roles text[];
BEGIN
 IF v_actor IS NULL THEN
  RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501';
 END IF;

 IF _event_type NOT IN ('used','returned','discarded') THEN
  RAISE EXCEPTION 'Tipo de operação não suportado' USING ERRCODE='22023';
 END IF;

 IF _reason IS NULL OR length(btrim(_reason))<3 OR length(_reason)>2000 THEN
  RAISE EXCEPTION 'Indique um motivo com pelo menos 3 caracteres' USING ERRCODE='check_violation';
 END IF;

 IF (_quantity IS NULL)<> (_unit_code IS NULL)
  OR (_quantity IS NOT NULL AND _quantity<=0)
  OR (_unit_code IS NOT NULL AND length(btrim(_unit_code))=0) THEN
  RAISE EXCEPTION 'Quantidade e unidade têm de ser indicadas em conjunto e ser positivas' USING ERRCODE='check_violation';
 END IF;

 IF _reference IS NOT NULL AND length(_reference)>200 THEN
  RAISE EXCEPTION 'A referência não pode exceder 200 caracteres' USING ERRCODE='check_violation';
 END IF;

 SELECT * INTO v_lot
 FROM public.inspect_lots
 WHERE id=_lot_id
 FOR UPDATE;

 IF NOT FOUND THEN
  RAISE EXCEPTION 'Lote não encontrado' USING ERRCODE='P0002';
 END IF;

 IF v_lot.status<>'active' THEN
  RAISE EXCEPTION 'Só é possível registar operações em lotes activos' USING ERRCODE='check_violation';
 END IF;

 IF _event_type='returned' AND (v_lot.origin_type<>'supplier' OR v_lot.supplier_id IS NULL) THEN
  RAISE EXCEPTION 'A devolução ao fornecedor só se aplica a lotes de origem externa' USING ERRCODE='check_violation';
 END IF;

 v_allowed_roles:=CASE
  WHEN _event_type='used' THEN ARRAY['manager','haccp_responsible','staff']::text[]
  ELSE ARRAY['manager','haccp_responsible']::text[]
 END;

 IF NOT private.inspect_has_active_establishment_role(
  v_lot.inspect_organisation_id,v_lot.establishment_id,v_allowed_roles
 ) THEN
  RAISE EXCEPTION 'Sem competência para registar esta operação' USING ERRCODE='42501';
 END IF;

 INSERT INTO public.inspect_lot_events(
  inspect_organisation_id,establishment_id,lot_id,event_type,actor_id,payload
 ) VALUES(
  v_lot.inspect_organisation_id,v_lot.establishment_id,v_lot.id,_event_type,v_actor,
  jsonb_strip_nulls(jsonb_build_object(
   'reason',btrim(_reason),
   'quantity',_quantity,
   'unit_code',nullif(btrim(_unit_code),''),
   'reference',nullif(btrim(_reference),''),
   'supplier_id',CASE WHEN _event_type='returned' THEN v_lot.supplier_id ELSE NULL END
  ))
 ) RETURNING id INTO v_event_id;

 RETURN v_event_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.inspect_record_lot_operation(uuid,text,text,numeric,text,text)
 FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_record_lot_operation(uuid,text,text,numeric,text,text)
 TO authenticated;

COMMENT ON FUNCTION public.inspect_record_lot_operation(uuid,text,text,numeric,text,text)
 IS 'Regista utilização, devolução ao fornecedor ou eliminação como evento imutável; não altera stock, quantidade ou estado do lote.';

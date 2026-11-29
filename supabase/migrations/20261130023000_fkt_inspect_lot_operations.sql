-- FKT Inspect: transactional lot registration and transformation RPCs.
-- Depends on receiving and lot lineage foundations. Repository/CI only;
-- do not apply to remote Supabase without explicit approval.

-- Direct writes are replaced by narrowly-scoped transactional RPCs.
REVOKE INSERT,UPDATE,DELETE ON public.inspect_lots FROM authenticated;
REVOKE INSERT (inspect_organisation_id,establishment_id,food_product_id,internal_lot_code,supplier_lot_code,
 origin_type,supplier_id,received_on,prepared_at,expiry_date,quantity,unit_code,notes) ON public.inspect_lots FROM authenticated;
REVOKE UPDATE (status,notes) ON public.inspect_lots FROM authenticated;
REVOKE INSERT,UPDATE,DELETE ON public.inspect_lot_receipt_items FROM authenticated;
REVOKE INSERT (inspect_organisation_id,establishment_id,lot_id,receipt_item_id,quantity,unit_code)
 ON public.inspect_lot_receipt_items FROM authenticated;
REVOKE INSERT,UPDATE,DELETE ON public.inspect_lot_transformations FROM authenticated;
REVOKE INSERT (inspect_organisation_id,establishment_id,output_lot_id,performed_at,performed_by,
 description,procedure_reference,procedure_version) ON public.inspect_lot_transformations FROM authenticated;
REVOKE INSERT,UPDATE,DELETE ON public.inspect_lot_transformation_inputs FROM authenticated;
REVOKE INSERT (inspect_organisation_id,establishment_id,transformation_id,input_lot_id,quantity,unit_code)
 ON public.inspect_lot_transformation_inputs FROM authenticated;

CREATE OR REPLACE FUNCTION public.inspect_register_supplier_lot(
 _receipt_item_id uuid,
 _internal_lot_code text,
 _supplier_lot_code text,
 _expiry_date date,
 _quantity numeric,
 _unit_code text,
 _notes text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE
 v_actor uuid:=auth.uid();
 v_item public.inspect_receipt_items%ROWTYPE;
 v_receipt public.inspect_receipts%ROWTYPE;
 v_lot_id uuid;
 v_allocated numeric(12,3);
BEGIN
 IF v_actor IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501'; END IF;
 SELECT * INTO v_item FROM public.inspect_receipt_items
  WHERE id=_receipt_item_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Linha de recepção não encontrada' USING ERRCODE='P0002'; END IF;
 SELECT * INTO v_receipt FROM public.inspect_receipts
  WHERE id=v_item.receipt_id
   AND inspect_organisation_id=v_item.inspect_organisation_id
   AND establishment_id=v_item.establishment_id;
 IF v_receipt.overall_status NOT IN ('accepted','partially_accepted')
  OR v_item.condition_status<>'accepted' THEN
  RAISE EXCEPTION 'Só é possível criar lotes a partir de linhas aceites numa recepção finalizada'
   USING ERRCODE='check_violation';
 END IF;
 IF NOT private.inspect_has_active_establishment_role(
  v_item.inspect_organisation_id,v_item.establishment_id,ARRAY['manager','haccp_responsible']::text[]
 ) THEN RAISE EXCEPTION 'Sem competência para registar lotes' USING ERRCODE='42501'; END IF;
 IF _quantity IS NULL OR _quantity<=0 OR _unit_code IS NULL OR length(btrim(_unit_code))=0
  OR v_item.quantity IS NULL OR v_item.unit_code<>_unit_code THEN
  RAISE EXCEPTION 'Quantidade e unidade do lote têm de corresponder à linha de recepção'
   USING ERRCODE='check_violation';
 END IF;
 SELECT coalesce(sum(quantity),0) INTO v_allocated
  FROM public.inspect_lot_receipt_items
  WHERE receipt_item_id=v_item.id
   AND inspect_organisation_id=v_item.inspect_organisation_id
   AND establishment_id=v_item.establishment_id;
 IF v_allocated+_quantity>v_item.quantity THEN
  RAISE EXCEPTION 'A quantidade dos lotes excede a quantidade aceite na recepção'
   USING ERRCODE='check_violation';
 END IF;
 INSERT INTO public.inspect_lots(
  inspect_organisation_id,establishment_id,food_product_id,internal_lot_code,
  supplier_lot_code,origin_type,supplier_id,received_on,expiry_date,quantity,unit_code,notes
 ) VALUES(
  v_item.inspect_organisation_id,v_item.establishment_id,v_item.food_product_id,_internal_lot_code,
  nullif(btrim(_supplier_lot_code),''),'supplier',v_receipt.supplier_id,
  v_receipt.received_at::date,_expiry_date,_quantity,_unit_code,_notes
 ) RETURNING id INTO v_lot_id;
 INSERT INTO public.inspect_lot_receipt_items(
  inspect_organisation_id,establishment_id,lot_id,receipt_item_id,quantity,unit_code
 ) VALUES(v_item.inspect_organisation_id,v_item.establishment_id,v_lot_id,v_item.id,_quantity,_unit_code);
 RETURN v_lot_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.inspect_register_supplier_lot(uuid,text,text,date,numeric,text,text)
 FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_register_supplier_lot(uuid,text,text,date,numeric,text,text)
 TO authenticated;

CREATE OR REPLACE FUNCTION public.inspect_record_lot_transformation(
 _output_internal_lot_code text,
 _output_food_product_id uuid,
 _performed_at timestamptz,
 _description text,
 _inputs jsonb,
 _output_expiry_date date DEFAULT NULL,
 _output_quantity numeric DEFAULT NULL,
 _output_unit_code text DEFAULT NULL,
 _procedure_reference text DEFAULT NULL,
 _procedure_version text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE
 v_actor uuid:=auth.uid();
 v_org uuid;
 v_establishment uuid;
 v_output_lot_id uuid;
 v_transformation_id uuid;
 v_input_count integer;
 v_valid_count integer;
 v_input record;
BEGIN
 IF v_actor IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501'; END IF;
 IF jsonb_typeof(_inputs)<>'array' OR jsonb_array_length(_inputs)=0 THEN
  RAISE EXCEPTION 'A transformação exige pelo menos um lote de entrada' USING ERRCODE='check_violation';
 END IF;
 IF (_output_quantity IS NULL)<> (_output_unit_code IS NULL)
  OR (_output_quantity IS NOT NULL AND _output_quantity<=0) THEN
  RAISE EXCEPTION 'Quantidade e unidade do lote de saída têm de ser indicadas em conjunto' USING ERRCODE='check_violation';
 END IF;
 SELECT count(*) INTO v_input_count FROM jsonb_to_recordset(_inputs) AS x(lot_id uuid,quantity numeric,unit_code text);
 IF v_input_count<>jsonb_array_length(_inputs) THEN
  RAISE EXCEPTION 'Formato de lotes de entrada inválido' USING ERRCODE='22023';
 END IF;
 SELECT l.inspect_organisation_id,l.establishment_id INTO v_org,v_establishment
 FROM public.inspect_lots l
 JOIN public.inspect_establishments e ON e.id=l.establishment_id
  AND e.inspect_organisation_id=l.inspect_organisation_id
 WHERE l.id=(SELECT (x->>'lot_id')::uuid FROM jsonb_array_elements(_inputs) x LIMIT 1)
  AND l.status='active';
 IF NOT FOUND THEN RAISE EXCEPTION 'Lote de entrada inexistente ou inactivo' USING ERRCODE='P0002'; END IF;
 IF NOT private.inspect_has_active_establishment_role(
  v_org,v_establishment,ARRAY['manager','haccp_responsible']::text[]
 ) THEN RAISE EXCEPTION 'Sem competência para registar transformações' USING ERRCODE='42501'; END IF;
 SELECT count(*) INTO v_valid_count
 FROM jsonb_to_recordset(_inputs) AS x(lot_id uuid,quantity numeric,unit_code text)
 JOIN public.inspect_lots l ON l.id=x.lot_id
  AND l.inspect_organisation_id=v_org AND l.establishment_id=v_establishment
 WHERE l.status='active'
  AND ((x.quantity IS NULL AND x.unit_code IS NULL)
    OR (x.quantity>0 AND x.unit_code IS NOT NULL AND length(btrim(x.unit_code))>0));
 IF v_valid_count<>v_input_count THEN
  RAISE EXCEPTION 'Todos os lotes de entrada têm de estar activos no mesmo estabelecimento e ter quantidades/unidades válidas'
   USING ERRCODE='check_violation';
 END IF;
 IF (SELECT count(DISTINCT x.lot_id) FROM jsonb_to_recordset(_inputs) AS x(lot_id uuid,quantity numeric,unit_code text))<>v_input_count THEN
  RAISE EXCEPTION 'Não repita o mesmo lote na transformação' USING ERRCODE='check_violation';
 END IF;
 INSERT INTO public.inspect_lots(
  inspect_organisation_id,establishment_id,food_product_id,internal_lot_code,
  origin_type,prepared_at,expiry_date,quantity,unit_code
 ) VALUES(v_org,v_establishment,_output_food_product_id,_output_internal_lot_code,
  'transformation',_performed_at,_output_expiry_date,_output_quantity,_output_unit_code)
 RETURNING id INTO v_output_lot_id;
 INSERT INTO public.inspect_lot_transformations(
  inspect_organisation_id,establishment_id,output_lot_id,performed_at,performed_by,
  description,procedure_reference,procedure_version
 ) VALUES(v_org,v_establishment,v_output_lot_id,_performed_at,v_actor,
  _description,_procedure_reference,_procedure_version)
 RETURNING id INTO v_transformation_id;
 FOR v_input IN
  SELECT * FROM jsonb_to_recordset(_inputs) AS x(lot_id uuid,quantity numeric,unit_code text)
 LOOP
  INSERT INTO public.inspect_lot_transformation_inputs(
   inspect_organisation_id,establishment_id,transformation_id,input_lot_id,quantity,unit_code
  ) VALUES(v_org,v_establishment,v_transformation_id,v_input.lot_id,v_input.quantity,v_input.unit_code);
 END LOOP;
 RETURN v_output_lot_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.inspect_record_lot_transformation(text,uuid,timestamptz,text,jsonb,date,numeric,text,text,text)
 FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_record_lot_transformation(text,uuid,timestamptz,text,jsonb,date,numeric,text,text,text)
 TO authenticated;

COMMENT ON FUNCTION public.inspect_register_supplier_lot(uuid,text,text,date,numeric,text,text)
 IS 'Cria atomicamente um lote externo e liga-o a uma linha aceite, sem exceder a quantidade recebida.';
COMMENT ON FUNCTION public.inspect_record_lot_transformation(text,uuid,timestamptz,text,jsonb,date,numeric,text,text,text)
 IS 'Cria atomicamente um lote interno de saída e a linhagem para todos os lotes de entrada.';

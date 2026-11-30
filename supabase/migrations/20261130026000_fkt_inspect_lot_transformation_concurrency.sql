-- FKT Inspect: serialize lot transformations against concurrent lot-state changes.
-- Repository/CI only. Do not apply to remote Supabase without explicit approval.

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
 v_locked_count integer;
 v_input record;
BEGIN
 IF v_actor IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501'; END IF;
 IF _inputs IS NULL OR jsonb_typeof(_inputs)<>'array' OR jsonb_array_length(_inputs)=0 THEN
  RAISE EXCEPTION 'A transformação exige pelo menos um lote de entrada' USING ERRCODE='check_violation';
 END IF;
 IF (_output_quantity IS NULL)<> (_output_unit_code IS NULL)
  OR (_output_quantity IS NOT NULL AND _output_quantity<=0) THEN
  RAISE EXCEPTION 'Quantidade e unidade do lote de saída têm de ser indicadas em conjunto' USING ERRCODE='check_violation';
 END IF;

 SELECT count(*) INTO v_input_count
 FROM jsonb_to_recordset(_inputs) AS x(lot_id uuid,quantity numeric,unit_code text);
 IF v_input_count<>jsonb_array_length(_inputs)
  OR (SELECT count(DISTINCT x.lot_id)
      FROM jsonb_to_recordset(_inputs) AS x(lot_id uuid,quantity numeric,unit_code text))<>v_input_count THEN
  RAISE EXCEPTION 'Lotes de entrada inválidos ou repetidos' USING ERRCODE='check_violation';
 END IF;

 -- Resolve the tenant from the first input, then authorize before locking rows.
 -- The lock query below verifies that every input belongs to this exact scope.
 SELECT l.inspect_organisation_id,l.establishment_id
 INTO v_org,v_establishment
 FROM public.inspect_lots l
 JOIN public.inspect_establishments e
  ON e.id=l.establishment_id AND e.inspect_organisation_id=l.inspect_organisation_id
 WHERE l.id=(SELECT (x->>'lot_id')::uuid FROM jsonb_array_elements(_inputs) x LIMIT 1);
 IF NOT FOUND THEN RAISE EXCEPTION 'Lote de entrada inexistente' USING ERRCODE='P0002'; END IF;

 IF NOT private.inspect_has_active_establishment_role(
  v_org,v_establishment,ARRAY['manager','haccp_responsible']::text[]
 ) THEN RAISE EXCEPTION 'Sem competência para registar transformações' USING ERRCODE='42501'; END IF;

 -- Lock every input in deterministic UUID order. Concurrent status changes or
 -- transformations now serialize against this operation; the following read
 -- checks the committed row versions after the locks have been acquired.
 PERFORM l.id
 FROM public.inspect_lots l
 JOIN jsonb_to_recordset(_inputs) AS x(lot_id uuid,quantity numeric,unit_code text)
  ON x.lot_id=l.id
 WHERE l.inspect_organisation_id=v_org
  AND l.establishment_id=v_establishment
 ORDER BY l.id
 FOR UPDATE OF l;
 GET DIAGNOSTICS v_locked_count=ROW_COUNT;

 IF v_locked_count<>v_input_count THEN
  RAISE EXCEPTION 'Todos os lotes de entrada têm de pertencer ao mesmo estabelecimento' USING ERRCODE='check_violation';
 END IF;

 SELECT count(*) INTO v_valid_count
 FROM jsonb_to_recordset(_inputs) AS x(lot_id uuid,quantity numeric,unit_code text)
 JOIN public.inspect_lots l ON l.id=x.lot_id
  AND l.inspect_organisation_id=v_org AND l.establishment_id=v_establishment
 WHERE l.status='active'
  AND ((x.quantity IS NULL AND x.unit_code IS NULL)
    OR (x.quantity>0 AND x.unit_code IS NOT NULL AND length(btrim(x.unit_code))>0));
 IF v_valid_count<>v_input_count THEN
  RAISE EXCEPTION 'Todos os lotes de entrada têm de estar activos e ter quantidades/unidades válidas'
   USING ERRCODE='check_violation';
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

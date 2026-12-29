-- FKT Inspect: server-authoritative creation of food receiving records.
-- Repository/CI only. Do not apply to remote Supabase without explicit approval.

CREATE OR REPLACE FUNCTION public.inspect_create_receipt(
  _inspect_organisation_id uuid,
  _establishment_id uuid,
  _supplier_id uuid,
  _received_at timestamptz,
  _delivery_reference text,
  _notes text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_receipt_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE = '42501';
  END IF;

  IF _received_at IS NULL THEN
    RAISE EXCEPTION 'A data de recepção é obrigatória' USING ERRCODE = '22004';
  END IF;

  IF NOT private.inspect_has_active_establishment_role(
    _inspect_organisation_id,
    _establishment_id,
    ARRAY['manager','haccp_responsible']::text[]
  ) THEN
    RAISE EXCEPTION 'Sem competência para registar recepções neste estabelecimento'
      USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.inspect_suppliers s
    WHERE s.id = _supplier_id
      AND s.inspect_organisation_id = _inspect_organisation_id
      AND s.establishment_id = _establishment_id
      AND s.status = 'active'
  ) THEN
    RAISE EXCEPTION 'Fornecedor não encontrado ou inactivo'
      USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.inspect_receipts (
    inspect_organisation_id,
    establishment_id,
    supplier_id,
    received_at,
    delivery_reference,
    notes
  )
  VALUES (
    _inspect_organisation_id,
    _establishment_id,
    _supplier_id,
    _received_at,
    NULLIF(btrim(_delivery_reference), ''),
    NULLIF(btrim(_notes), '')
  )
  RETURNING id INTO v_receipt_id;

  RETURN v_receipt_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.inspect_create_receipt(uuid,uuid,uuid,timestamptz,text,text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.inspect_create_receipt(uuid,uuid,uuid,timestamptz,text,text)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.inspect_add_receipt_item(
  _receipt_id uuid,
  _food_product_id uuid,
  _quantity numeric,
  _unit_code text,
  _temperature_value numeric,
  _temperature_unit text,
  _condition_status text,
  _rejection_reason text,
  _notes text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_receipt public.inspect_receipts%ROWTYPE;
  v_item_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE = '42501';
  END IF;

  -- Serialize item creation against receipt finalisation.
  SELECT *
  INTO v_receipt
  FROM public.inspect_receipts r
  WHERE r.id = _receipt_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Recepção não encontrada' USING ERRCODE = 'P0002';
  END IF;

  IF NOT private.inspect_has_active_establishment_role(
    v_receipt.inspect_organisation_id,
    v_receipt.establishment_id,
    ARRAY['manager','haccp_responsible']::text[]
  ) THEN
    RAISE EXCEPTION 'Sem competência para registar artigos nesta recepção'
      USING ERRCODE = '42501';
  END IF;

  IF v_receipt.overall_status <> 'pending_review' THEN
    RAISE EXCEPTION 'Não é possível adicionar artigos a uma recepção finalizada'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.inspect_food_products p
    WHERE p.id = _food_product_id
      AND p.inspect_organisation_id = v_receipt.inspect_organisation_id
      AND p.establishment_id = v_receipt.establishment_id
      AND p.status = 'active'
  ) THEN
    RAISE EXCEPTION 'Produto alimentar não encontrado ou inactivo'
      USING ERRCODE = 'P0002';
  END IF;

  IF (_quantity IS NULL) <> (_unit_code IS NULL)
     OR (_quantity IS NOT NULL AND _quantity <= 0)
     OR (_unit_code IS NOT NULL AND length(btrim(_unit_code)) = 0) THEN
    RAISE EXCEPTION 'Quantidade e unidade inválidas'
      USING ERRCODE = 'check_violation';
  END IF;

  IF (_temperature_value IS NULL) <> (_temperature_unit IS NULL)
     OR (_temperature_value IS NOT NULL AND _temperature_value NOT BETWEEN -100 AND 200)
     OR (_temperature_unit IS NOT NULL AND length(btrim(_temperature_unit)) = 0) THEN
    RAISE EXCEPTION 'Temperatura e unidade inválidas'
      USING ERRCODE = 'check_violation';
  END IF;

  IF _condition_status NOT IN ('accepted','rejected') THEN
    RAISE EXCEPTION 'A condição do artigo tem de ser aceite ou rejeitada'
      USING ERRCODE = 'check_violation';
  END IF;

  IF _condition_status = 'rejected'
     AND length(btrim(coalesce(_rejection_reason, ''))) NOT BETWEEN 2 AND 1000 THEN
    RAISE EXCEPTION 'A rejeição exige um motivo entre 2 e 1000 caracteres'
      USING ERRCODE = 'check_violation';
  END IF;

  INSERT INTO public.inspect_receipt_items (
    inspect_organisation_id,
    establishment_id,
    receipt_id,
    food_product_id,
    quantity,
    unit_code,
    temperature_value,
    temperature_unit,
    condition_status,
    rejection_reason,
    notes
  )
  VALUES (
    v_receipt.inspect_organisation_id,
    v_receipt.establishment_id,
    v_receipt.id,
    _food_product_id,
    _quantity,
    NULLIF(btrim(_unit_code), ''),
    _temperature_value,
    NULLIF(btrim(_temperature_unit), ''),
    _condition_status,
    CASE WHEN _condition_status = 'rejected'
      THEN btrim(_rejection_reason) ELSE NULL END,
    NULLIF(btrim(_notes), '')
  )
  RETURNING id INTO v_item_id;

  RETURN v_item_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.inspect_add_receipt_item(uuid,uuid,numeric,text,numeric,text,text,text,text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.inspect_add_receipt_item(uuid,uuid,numeric,text,numeric,text,text,text,text)
  TO authenticated;

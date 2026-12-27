BEGIN;

ALTER TABLE public.fleet_import_calculations
  ADD COLUMN reviewed_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  ADD COLUMN reviewed_at timestamptz,
  ADD COLUMN finance_item_id uuid,
  ADD CONSTRAINT fleet_import_calculations_review_pair_check CHECK (
    (status='pending_review' AND reviewed_by IS NULL AND reviewed_at IS NULL AND finance_item_id IS NULL)
    OR (status='rejected' AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL AND finance_item_id IS NULL)
    OR (status='approved' AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL AND finance_item_id IS NOT NULL)
  ),
  ADD CONSTRAINT fleet_import_calculations_finance_item_fk
    FOREIGN KEY(finance_item_id,workspace_id)
    REFERENCES public.finance_items(id,workspace_id) ON DELETE RESTRICT;

CREATE UNIQUE INDEX fleet_import_calculations_finance_item_unique
  ON public.fleet_import_calculations(finance_item_id)
  WHERE finance_item_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.fkt_fleet_review_import_calculation(
  _workspace_id uuid,
  _calculation_id uuid,
  _decision text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := auth.uid();
  _calc public.fleet_import_calculations%ROWTYPE;
  _batch public.fleet_import_batches%ROWTYPE;
  _contract public.fleet_contracts%ROWTYPE;
  _item_id uuid;
  _description text;
BEGIN
  IF _actor IS NULL THEN
    RAISE EXCEPTION 'Sessão inválida' USING ERRCODE='42501';
  END IF;
  IF _decision IS NULL OR _decision NOT IN ('approve','reject') THEN
    RAISE EXCEPTION 'Decisão de revisão inválida' USING ERRCODE='22023';
  END IF;
  IF NOT private.fleet_has_capability(_workspace_id,'manage_fleet')
    OR NOT private.fleet_has_capability(_workspace_id,'view_economics') THEN
    RAISE EXCEPTION 'Sem permissões para rever cálculos Fleet' USING ERRCODE='42501';
  END IF;
  IF _decision='approve' AND NOT private.finance_has_capability(_workspace_id,'manage_items') THEN
    RAISE EXCEPTION 'É necessária permissão para criar compromissos na Tesouraria' USING ERRCODE='42501';
  END IF;

  SELECT * INTO _calc
  FROM public.fleet_import_calculations
  WHERE id=_calculation_id AND workspace_id=_workspace_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Cálculo não encontrado' USING ERRCODE='P0002'; END IF;

  IF _calc.status <> 'pending_review' THEN
    RETURN jsonb_build_object(
      'calculation_id',_calc.id,'status',_calc.status,
      'finance_item_id',_calc.finance_item_id,'changed',false
    );
  END IF;

  IF _decision='reject' THEN
    UPDATE public.fleet_import_calculations
    SET status='rejected',reviewed_by=_actor,reviewed_at=clock_timestamp()
    WHERE id=_calc.id AND workspace_id=_workspace_id;
    RETURN jsonb_build_object(
      'calculation_id',_calc.id,'status','rejected','finance_item_id',NULL,'changed',true
    );
  END IF;

  SELECT * INTO _batch FROM public.fleet_import_batches
  WHERE id=_calc.import_batch_id AND workspace_id=_workspace_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Lote de importação não encontrado' USING ERRCODE='P0002'; END IF;

  SELECT * INTO _contract FROM public.fleet_contracts
  WHERE id=_calc.contract_id AND workspace_id=_workspace_id;
  IF NOT FOUND OR _contract.status <> 'active' THEN
    RAISE EXCEPTION 'O contrato tem de continuar activo para aprovar o cálculo' USING ERRCODE='55000';
  END IF;

  _description := left(
    'FKT Frotas · ' ||
    CASE WHEN _calc.settlement_direction='receivable' THEN 'A receber' ELSE 'A pagar' END ||
    ' · ' || COALESCE(_calc.calculation_snapshot->>'component_description','Condição contratual') ||
    ' · lote ' || _calc.import_batch_id::text,
    240
  );

  INSERT INTO public.finance_items(
    workspace_id,item_type,description,entity_id,asset_code,amount,
    issue_date,due_date,document_reference,status,notes,created_by,
    source_module,source_record_id
  ) VALUES (
    _workspace_id,_calc.settlement_direction,_description,_contract.counterparty_entity_id,
    _calc.asset_code,_calc.calculated_amount,CURRENT_DATE,NULL,
    'Fleet calculation ' || _calc.id::text,'open',
    'Compromisso criado após aprovação humana de cálculo variável Fleet. ' ||
      'Linha importada ' || _calc.import_row_id::text || '; contrato ' || _calc.contract_id::text ||
      '; versão ' || _calc.contract_version_id::text || '; taxa ' || _calc.calculation_rate::text ||
      '% sobre ' || _calc.calculation_basis || '. Não representa recebimento nem pagamento.',
    _actor,'fleet',_calc.id
  )
  ON CONFLICT (workspace_id,source_module,source_record_id)
    WHERE source_module IS NOT NULL
    DO NOTHING
  RETURNING id INTO _item_id;

  IF _item_id IS NULL THEN
    SELECT id INTO _item_id FROM public.finance_items
    WHERE workspace_id=_workspace_id AND source_module='fleet' AND source_record_id=_calc.id;
  END IF;
  IF _item_id IS NULL THEN
    RAISE EXCEPTION 'Não foi possível confirmar o compromisso criado na Tesouraria' USING ERRCODE='23514';
  END IF;

  UPDATE public.fleet_import_calculations
  SET status='approved',reviewed_by=_actor,reviewed_at=clock_timestamp(),finance_item_id=_item_id
  WHERE id=_calc.id AND workspace_id=_workspace_id;

  RETURN jsonb_build_object(
    'calculation_id',_calc.id,'status','approved','finance_item_id',_item_id,'changed',true
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_fleet_review_import_calculation(uuid,uuid,text)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fkt_fleet_review_import_calculation(uuid,uuid,text)
  TO authenticated;

COMMENT ON FUNCTION public.fkt_fleet_review_import_calculation(uuid,uuid,text) IS
  'Rejeita uma proposta ou aprova-a e cria exactamente um compromisso na Tesouraria. Nunca regista recebimentos ou pagamentos.';

COMMIT;

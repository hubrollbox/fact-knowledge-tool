BEGIN;

CREATE TABLE public.fleet_import_calculations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  import_batch_id uuid NOT NULL,
  import_row_id uuid NOT NULL,
  contract_id uuid NOT NULL,
  contract_version_id uuid NOT NULL,
  component_id uuid NOT NULL,
  source_amount numeric(38,8) NOT NULL CHECK (source_amount > 0),
  source_asset_code text NOT NULL CHECK (source_asset_code ~ '^[A-Z]{3}$'),
  calculation_rate numeric(18,8) NOT NULL CHECK (calculation_rate > 0 AND calculation_rate <= 100),
  calculated_amount numeric(38,8) NOT NULL CHECK (calculated_amount > 0),
  asset_code text NOT NULL REFERENCES public.finance_assets(code) ON DELETE RESTRICT,
  settlement_direction text NOT NULL CHECK (settlement_direction IN ('receivable','payable')),
  calculation_basis text NOT NULL CHECK (calculation_basis IN ('gross_revenue','net_revenue')),
  status text NOT NULL DEFAULT 'pending_review'
    CHECK (status IN ('pending_review','approved','rejected')),
  calculation_snapshot jsonb NOT NULL CHECK (jsonb_typeof(calculation_snapshot)='object'),
  finance_item_id uuid,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  reviewed_at timestamptz,
  review_note text CHECK (review_note IS NULL OR char_length(review_note)<=1000),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT fleet_import_calculations_row_fk
    FOREIGN KEY(import_row_id,workspace_id)
    REFERENCES public.fleet_import_rows(id,workspace_id) ON DELETE RESTRICT,
  CONSTRAINT fleet_import_calculations_batch_fk
    FOREIGN KEY(import_batch_id,workspace_id)
    REFERENCES public.fleet_import_batches(id,workspace_id) ON DELETE RESTRICT,
  CONSTRAINT fleet_import_calculations_contract_fk
    FOREIGN KEY(contract_id,workspace_id)
    REFERENCES public.fleet_contracts(id,workspace_id) ON DELETE RESTRICT,
  CONSTRAINT fleet_import_calculations_version_fk
    FOREIGN KEY(contract_version_id,contract_id)
    REFERENCES public.fleet_contract_versions(id,contract_id) ON DELETE RESTRICT,
  CONSTRAINT fleet_import_calculations_component_fk
    FOREIGN KEY(component_id,workspace_id)
    REFERENCES public.fleet_contract_economic_components(id,workspace_id) ON DELETE RESTRICT,
  CONSTRAINT fleet_import_calculations_finance_item_fk
    FOREIGN KEY(finance_item_id,workspace_id)
    REFERENCES public.finance_items(id,workspace_id) ON DELETE RESTRICT,
  CONSTRAINT fleet_import_calculations_review_state_check CHECK (
    (status='pending_review' AND reviewed_by IS NULL AND reviewed_at IS NULL AND finance_item_id IS NULL)
    OR (status='approved' AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL AND finance_item_id IS NOT NULL)
    OR (status='rejected' AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL AND finance_item_id IS NULL)
  ),
  CONSTRAINT fleet_import_calculations_row_component_unique
    UNIQUE(workspace_id,import_row_id,component_id),
  CONSTRAINT fleet_import_calculations_id_workspace_unique UNIQUE(id,workspace_id)
);

CREATE INDEX fleet_import_calculations_workspace_status_idx
  ON public.fleet_import_calculations(workspace_id,status,created_at DESC);

ALTER TABLE public.fleet_import_calculations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.fleet_import_calculations FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.fleet_import_calculations TO authenticated;

CREATE POLICY fleet_import_calculations_select
  ON public.fleet_import_calculations FOR SELECT TO authenticated
  USING (
    private.fleet_has_capability(workspace_id,'view_fleet')
    AND private.fleet_has_capability(workspace_id,'view_economics')
  );

CREATE OR REPLACE FUNCTION public.fkt_fleet_calculate_import_row(
  _workspace_id uuid,
  _batch_id uuid,
  _row_id uuid,
  _component_id uuid
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := auth.uid();
  _row public.fleet_import_rows%ROWTYPE;
  _batch public.fleet_import_batches%ROWTYPE;
  _component public.fleet_contract_economic_components%ROWTYPE;
  _contract public.fleet_contracts%ROWTYPE;
  _mapped jsonb;
  _field text;
  _raw text;
  _normalized text;
  _source_amount numeric;
  _calculated numeric;
  _source_currency text;
  _inserted integer := 0;
  _existing public.fleet_import_calculations%ROWTYPE;
BEGIN
  IF _actor IS NULL THEN
    RAISE EXCEPTION 'Sessão inválida' USING ERRCODE='42501';
  END IF;
  IF NOT private.fleet_has_capability(_workspace_id,'manage_fleet')
    OR NOT private.fleet_has_capability(_workspace_id,'view_economics') THEN
    RAISE EXCEPTION 'Sem permissões para calcular importações financeiras Fleet' USING ERRCODE='42501';
  END IF;

  SELECT * INTO _batch FROM public.fleet_import_batches
  WHERE id=_batch_id AND workspace_id=_workspace_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Lote não encontrado' USING ERRCODE='P0002'; END IF;

  SELECT * INTO _row FROM public.fleet_import_rows
  WHERE id=_row_id AND batch_id=_batch_id AND workspace_id=_workspace_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Linha não encontrada neste lote' USING ERRCODE='P0002'; END IF;
  IF _row.row_status <> 'accepted' THEN
    RAISE EXCEPTION 'Só podem ser calculadas linhas previamente aceites' USING ERRCODE='55000';
  END IF;

  SELECT * INTO _component FROM public.fleet_contract_economic_components
  WHERE id=_component_id AND workspace_id=_workspace_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Componente económico não encontrado' USING ERRCODE='P0002'; END IF;
  IF _component.component_kind NOT IN ('percentage','revenue_share')
    OR _component.calculation_basis NOT IN ('gross_revenue','net_revenue') THEN
    RAISE EXCEPTION 'Só são suportadas comissões e partilhas sobre receita bruta ou líquida' USING ERRCODE='22023';
  END IF;

  SELECT * INTO _contract FROM public.fleet_contracts
  WHERE id=_component.contract_id AND workspace_id=_workspace_id;
  IF NOT FOUND OR _contract.status <> 'active' THEN
    RAISE EXCEPTION 'O contrato associado tem de estar activo' USING ERRCODE='55000';
  END IF;

  _mapped := _row.source_payload->'mapped_fields';
  _field := CASE _component.calculation_basis
    WHEN 'gross_revenue' THEN 'gross_amount'
    ELSE 'net_payout'
  END;
  _raw := NULLIF(btrim(_mapped->>_field),'');
  IF _raw IS NULL THEN
    RAISE EXCEPTION 'A linha não contém o campo financeiro necessário: %',_field USING ERRCODE='22023';
  END IF;

  _normalized := regexp_replace(_raw,'[[:space:]]','','g');
  IF position(',' in _normalized)>0 AND position('.' in _normalized)>0 THEN
    IF strpos(reverse(_normalized),',') < strpos(reverse(_normalized),'.') THEN
      _normalized := replace(_normalized,'.','');
      _normalized := replace(_normalized,',','.');
    ELSE
      _normalized := replace(_normalized,',','');
    END IF;
  ELSIF position(',' in _normalized)>0 THEN
    _normalized := replace(_normalized,',','.');
  END IF;
  IF _normalized !~ '^[+]?[0-9]+([.][0-9]{1,8})?$' THEN
    RAISE EXCEPTION 'Valor de origem inválido para cálculo' USING ERRCODE='22023';
  END IF;
  _source_amount := _normalized::numeric;
  _source_currency := COALESCE(NULLIF(upper(_mapped->>'currency'),''),_batch.declared_currency);
  IF _source_currency IS NULL OR _source_currency !~ '^[A-Z]{3}$' THEN
    RAISE EXCEPTION 'A moeda de origem não está identificada' USING ERRCODE='22023';
  END IF;
  IF _source_currency <> _component.asset_code THEN
    RAISE EXCEPTION 'A moeda de origem difere da moeda contratual; não existe conversão cambial nesta etapa' USING ERRCODE='22023';
  END IF;
  IF _source_amount <= 0 THEN
    RAISE EXCEPTION 'A receita de origem tem de ser superior a zero' USING ERRCODE='22023';
  END IF;

  IF _component.valid_from > COALESCE(_batch.period_end,_batch.period_start,CURRENT_DATE)
    OR (_component.valid_until IS NOT NULL AND _component.valid_until < COALESCE(_batch.period_start,_batch.period_end,CURRENT_DATE)) THEN
    RAISE EXCEPTION 'A vigência do componente não abrange o período do lote' USING ERRCODE='22023';
  END IF;

  _calculated := round(_source_amount * _component.rate / 100,8);
  IF _calculated <= 0 THEN
    RAISE EXCEPTION 'O resultado calculado não é válido' USING ERRCODE='22023';
  END IF;

  INSERT INTO public.fleet_import_calculations(
    workspace_id,import_batch_id,import_row_id,contract_id,contract_version_id,component_id,
    source_amount,source_asset_code,calculation_rate,calculated_amount,asset_code,
    settlement_direction,calculation_basis,calculation_snapshot,created_by
  ) VALUES (
    _workspace_id,_batch_id,_row.id,_component.contract_id,_component.contract_version_id,_component.id,
    _source_amount,_source_currency,_component.rate,_calculated,_component.asset_code,
    _component.settlement_direction,_component.calculation_basis,
    jsonb_build_object(
      'source_field',_field,
      'source_row_number',_row.source_row_number,
      'component_description',_component.description,
      'component_kind',_component.component_kind,
      'rate',_component.rate,
      'periodicity',_component.periodicity,
      'batch_id',_batch.id,
      'batch_period_start',_batch.period_start,
      'batch_period_end',_batch.period_end,
      'formula','source_amount * rate / 100',
      'result','pending human review'
    ),_actor
  )
  ON CONFLICT (workspace_id,import_row_id,component_id) DO NOTHING;
  GET DIAGNOSTICS _inserted = ROW_COUNT;

  SELECT * INTO _existing FROM public.fleet_import_calculations
  WHERE workspace_id=_workspace_id AND import_row_id=_row.id AND component_id=_component.id;
  RETURN jsonb_build_object(
    'calculation_id',_existing.id,
    'calculated_amount',_existing.calculated_amount,
    'asset_code',_existing.asset_code,
    'status',_existing.status,
    'created',_inserted=1
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.fkt_fleet_review_import_calculation(
  _workspace_id uuid,
  _calculation_id uuid,
  _decision text,
  _reason text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := auth.uid();
  _calculation public.fleet_import_calculations%ROWTYPE;
  _contract public.fleet_contracts%ROWTYPE;
  _batch public.fleet_import_batches%ROWTYPE;
  _finance_item_id uuid;
  _description text;
  _reference text;
  _clean_reason text := NULLIF(btrim(_reason),'');
BEGIN
  IF _actor IS NULL THEN
    RAISE EXCEPTION 'Sessão inválida' USING ERRCODE='42501';
  END IF;
  IF _decision NOT IN ('approve','reject') THEN
    RAISE EXCEPTION 'Decisão inválida' USING ERRCODE='22023';
  END IF;
  IF NOT private.fleet_has_capability(_workspace_id,'manage_fleet')
    OR NOT private.fleet_has_capability(_workspace_id,'view_economics')
    OR NOT private.finance_has_capability(_workspace_id,'manage_items') THEN
    RAISE EXCEPTION 'Sem permissões para aprovar liquidações Fleet na Tesouraria' USING ERRCODE='42501';
  END IF;
  IF _decision='reject' AND _clean_reason IS NOT NULL AND char_length(_clean_reason)>1000 THEN
    RAISE EXCEPTION 'A nota de rejeição excede 1.000 caracteres' USING ERRCODE='22023';
  END IF;
  IF _decision='approve' AND _clean_reason IS NOT NULL AND char_length(_clean_reason)>1000 THEN
    RAISE EXCEPTION 'A nota excede 1.000 caracteres' USING ERRCODE='22023';
  END IF;

  SELECT * INTO _calculation FROM public.fleet_import_calculations
  WHERE id=_calculation_id AND workspace_id=_workspace_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cálculo não encontrado neste workspace' USING ERRCODE='P0002';
  END IF;

  IF _calculation.status='approved' THEN
    RETURN jsonb_build_object('calculation_id',_calculation.id,'status','approved',
      'finance_item_id',_calculation.finance_item_id,'created',false);
  END IF;
  IF _calculation.status<>'pending_review' THEN
    RAISE EXCEPTION 'Este cálculo já foi rejeitado e não pode ser aprovado' USING ERRCODE='55000';
  END IF;

  IF _decision='reject' THEN
    UPDATE public.fleet_import_calculations
    SET status='rejected',reviewed_by=_actor,reviewed_at=clock_timestamp(),review_note=COALESCE(_clean_reason,'Rejeitado pelo utilizador')
    WHERE id=_calculation.id AND workspace_id=_workspace_id;
    RETURN jsonb_build_object('calculation_id',_calculation.id,'status','rejected','created',false);
  END IF;

  SELECT * INTO _contract FROM public.fleet_contracts
  WHERE id=_calculation.contract_id AND workspace_id=_workspace_id;
  IF NOT FOUND OR _contract.status<>'active' THEN
    RAISE EXCEPTION 'O contrato tem de continuar activo para aprovar a liquidação' USING ERRCODE='55000';
  END IF;
  SELECT * INTO _batch FROM public.fleet_import_batches
  WHERE id=_calculation.import_batch_id AND workspace_id=_workspace_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lote de origem não encontrado' USING ERRCODE='P0002';
  END IF;

  _description := left('FKT Frotas · ' || COALESCE(_contract.reference,'Contrato') ||
    ' · ' || CASE WHEN _calculation.settlement_direction='receivable' THEN 'Comissão a receber' ELSE 'Comissão a pagar' END,240);
  _reference := 'Fleet calculation ' || _calculation.id::text;

  INSERT INTO public.finance_items(
    workspace_id,item_type,description,entity_id,asset_code,amount,
    issue_date,document_reference,status,notes,created_by,source_module,source_record_id
  ) VALUES (
    _workspace_id,_calculation.settlement_direction,_description,_contract.counterparty_entity_id,
    _calculation.asset_code,_calculation.calculated_amount,CURRENT_DATE,_reference,'open',
    'Liquidação aprovada a partir de importação Fleet. Lote ' || _batch.id::text ||
      ', linha ' || _calculation.import_row_id::text || '. Base: ' || _calculation.calculation_basis ||
      '; origem: ' || _calculation.source_amount::text || ' ' || _calculation.source_asset_code ||
      '; taxa: ' || _calculation.calculation_rate::text || '%. A criação do compromisso não representa recebimento ou pagamento.',
    _actor,'fleet',_calculation.id
  )
  ON CONFLICT (workspace_id,source_module,source_record_id)
    WHERE source_module IS NOT NULL
    DO NOTHING
  RETURNING id INTO _finance_item_id;

  IF _finance_item_id IS NULL THEN
    SELECT id INTO _finance_item_id FROM public.finance_items
    WHERE workspace_id=_workspace_id AND source_module='fleet' AND source_record_id=_calculation.id;
  END IF;
  IF _finance_item_id IS NULL THEN
    RAISE EXCEPTION 'Não foi possível criar ou recuperar o compromisso na Tesouraria' USING ERRCODE='23514';
  END IF;

  UPDATE public.fleet_import_calculations
  SET status='approved',reviewed_by=_actor,reviewed_at=clock_timestamp(),
      review_note=_clean_reason,finance_item_id=_finance_item_id
  WHERE id=_calculation.id AND workspace_id=_workspace_id;

  RETURN jsonb_build_object('calculation_id',_calculation.id,'status','approved',
    'finance_item_id',_finance_item_id,'created',true);
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.fkt_fleet_review_import_calculation(uuid,uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fkt_fleet_review_import_calculation(uuid,uuid,text,text) TO authenticated;

COMMENT ON TABLE public.fleet_import_calculations IS
  'Cálculos auditáveis de comissões/partilhas importadas. Só a aprovação humana cria um compromisso na Tesouraria; nunca regista recebimentos ou pagamentos.';
COMMENT ON FUNCTION public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid) IS
  'Calcula uma proposta sobre receita bruta/líquida para uma linha aceite e componente contratual activo. Não cria movimentos financeiros.';
COMMENT ON FUNCTION public.fkt_fleet_review_import_calculation(uuid,uuid,text,text) IS
  'Aprova ou rejeita uma proposta de liquidação Fleet. A aprovação cria exactamente um compromisso na Tesouraria, sem registar fluxo de caixa.';

COMMIT;

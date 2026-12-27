BEGIN;

-- A calculation is a reviewable proposal. It is not a Finance item and does
-- not move money. Only accepted source rows and active contractual rules apply.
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
    RAISE EXCEPTION 'Sem permissões para calcular importações Fleet' USING ERRCODE='42501';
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
    RAISE EXCEPTION 'Esta etapa só calcula comissões e partilhas sobre receita bruta ou líquida' USING ERRCODE='22023';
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
  IF _source_currency IS NULL OR _source_currency !~ '^[A-Z]{3}

  IF _component.valid_from > COALESCE(_batch.period_end,_batch.period_start,CURRENT_DATE)
    OR (_component.valid_until IS NOT NULL AND _component.valid_until < COALESCE(_batch.period_start,_batch.period_end,CURRENT_DATE)) THEN
    RAISE EXCEPTION 'A vigência do componente não abrange o período do lote' USING ERRCODE='22023';
  END IF;

  _calculated := round(_source_amount * _component.rate / 100,8);
  IF _calculated <= 0 THEN RAISE EXCEPTION 'O resultado calculado não é válido' USING ERRCODE='22023'; END IF;

  INSERT INTO public.fleet_import_calculations(
    workspace_id,import_batch_id,import_row_id,contract_id,contract_version_id,component_id,
    source_amount,source_asset_code,calculation_rate,calculated_amount,asset_code,
    settlement_direction,calculation_basis,calculation_snapshot,created_by
  ) VALUES (
    _workspace_id,_batch_id,_row.id,_component.contract_id,_component.contract_version_id,_component.id,
    _source_amount,_source_currency,
    _component.rate,_calculated,_component.asset_code,_component.settlement_direction,
    _component.calculation_basis,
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
      'result','pending human review; no Finance item created'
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

REVOKE ALL ON FUNCTION public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid)
  TO authenticated;

COMMENT ON TABLE public.fleet_import_calculations IS
  'Propostas auditáveis de cálculo de comissões/partilhas a partir de linhas importadas aceites. Não cria movimentos na Tesouraria.';
COMMENT ON FUNCTION public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid) IS
  'Calcula uma proposta sobre receita bruta/líquida para uma linha aceite e componente contratual activo. Resultado fica pendente de revisão e não cria movimentos financeiros.';

COMMIT;
 THEN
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
  IF _calculated <= 0 THEN RAISE EXCEPTION 'O resultado calculado não é válido' USING ERRCODE='22023'; END IF;

  INSERT INTO public.fleet_import_calculations(
    workspace_id,import_batch_id,import_row_id,contract_id,contract_version_id,component_id,
    source_amount,source_asset_code,calculation_rate,calculated_amount,asset_code,
    settlement_direction,calculation_basis,calculation_snapshot,created_by
  ) VALUES (
    _workspace_id,_batch_id,_row.id,_component.contract_id,_component.contract_version_id,_component.id,
    _source_amount,COALESCE(NULLIF(upper(_mapped->>'currency'),''),_batch.declared_currency),
    _component.rate,_calculated,_component.asset_code,_component.settlement_direction,
    _component.calculation_basis,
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
      'result','pending human review; no Finance item created'
    ),_actor
  )
  ON CONFLICT (workspace_id,import_row_id,component_id) DO NOTHING;

  SELECT * INTO _existing FROM public.fleet_import_calculations
  WHERE workspace_id=_workspace_id AND import_row_id=_row.id AND component_id=_component.id;
  RETURN jsonb_build_object(
    'calculation_id',_existing.id,
    'calculated_amount',_existing.calculated_amount,
    'asset_code',_existing.asset_code,
    'status',_existing.status,
    'created',_existing.created_by=_actor
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid)
  TO authenticated;

COMMENT ON TABLE public.fleet_import_calculations IS
  'Propostas auditáveis de cálculo de comissões/partilhas a partir de linhas importadas aceites. Não cria movimentos na Tesouraria.';
COMMENT ON FUNCTION public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid) IS
  'Calcula uma proposta sobre receita bruta/líquida para uma linha aceite e componente contratual activo. Resultado fica pendente de revisão e não cria movimentos financeiros.';

COMMIT;
 THEN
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
  IF _calculated <= 0 THEN RAISE EXCEPTION 'O resultado calculado não é válido' USING ERRCODE='22023'; END IF;

  INSERT INTO public.fleet_import_calculations(
    workspace_id,import_batch_id,import_row_id,contract_id,contract_version_id,component_id,
    source_amount,source_asset_code,calculation_rate,calculated_amount,asset_code,
    settlement_direction,calculation_basis,calculation_snapshot,created_by
  ) VALUES (
    _workspace_id,_batch_id,_row.id,_component.contract_id,_component.contract_version_id,_component.id,
    _source_amount,_source_currency,
    _component.rate,_calculated,_component.asset_code,_component.settlement_direction,
    _component.calculation_basis,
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
      'result','pending human review; no Finance item created'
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

REVOKE ALL ON FUNCTION public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid)
  TO authenticated;

COMMENT ON TABLE public.fleet_import_calculations IS
  'Propostas auditáveis de cálculo de comissões/partilhas a partir de linhas importadas aceites. Não cria movimentos na Tesouraria.';
COMMENT ON FUNCTION public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid) IS
  'Calcula uma proposta sobre receita bruta/líquida para uma linha aceite e componente contratual activo. Resultado fica pendente de revisão e não cria movimentos financeiros.';

COMMIT;
 THEN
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
  IF _calculated <= 0 THEN RAISE EXCEPTION 'O resultado calculado não é válido' USING ERRCODE='22023'; END IF;

  INSERT INTO public.fleet_import_calculations(
    workspace_id,import_batch_id,import_row_id,contract_id,contract_version_id,component_id,
    source_amount,source_asset_code,calculation_rate,calculated_amount,asset_code,
    settlement_direction,calculation_basis,calculation_snapshot,created_by
  ) VALUES (
    _workspace_id,_batch_id,_row.id,_component.contract_id,_component.contract_version_id,_component.id,
    _source_amount,COALESCE(NULLIF(upper(_mapped->>'currency'),''),_batch.declared_currency),
    _component.rate,_calculated,_component.asset_code,_component.settlement_direction,
    _component.calculation_basis,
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
      'result','pending human review; no Finance item created'
    ),_actor
  )
  ON CONFLICT (workspace_id,import_row_id,component_id) DO NOTHING;

  SELECT * INTO _existing FROM public.fleet_import_calculations
  WHERE workspace_id=_workspace_id AND import_row_id=_row.id AND component_id=_component.id;
  RETURN jsonb_build_object(
    'calculation_id',_existing.id,
    'calculated_amount',_existing.calculated_amount,
    'asset_code',_existing.asset_code,
    'status',_existing.status,
    'created',_existing.created_by=_actor
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid)
  TO authenticated;

COMMENT ON TABLE public.fleet_import_calculations IS
  'Propostas auditáveis de cálculo de comissões/partilhas a partir de linhas importadas aceites. Não cria movimentos na Tesouraria.';
COMMENT ON FUNCTION public.fkt_fleet_calculate_import_row(uuid,uuid,uuid,uuid) IS
  'Calcula uma proposta sobre receita bruta/líquida para uma linha aceite e componente contratual activo. Resultado fica pendente de revisão e não cria movimentos financeiros.';

COMMIT;

-- FKT Works: first transactional budgeting operation.
-- Writes remain behind an authenticated public RPC wrapper. The private
-- SECURITY DEFINER implementation performs explicit workspace and actor checks.
-- This migration is source-only until reviewed and applied through the normal
-- local migration/test workflow; it must not be applied to the production DB here.

CREATE OR REPLACE FUNCTION private.works_calculate_budget_line(
  p_tipo_linha text,
  p_quantidade numeric,
  p_unidade text,
  p_preco_unitario numeric,
  p_valor_global numeric,
  p_desconto_tipo text,
  p_desconto_valor numeric,
  p_modo_preco text,
  p_taxa_iva numeric
)
RETURNS TABLE (
  valor_antes_desconto numeric,
  valor_desconto numeric,
  base_tributavel numeric,
  taxa_iva numeric,
  valor_iva numeric,
  total_com_iva numeric
)
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $function$
DECLARE
  v_bruto numeric;
  v_desconto numeric := 0;
  v_liquido numeric;
  v_base numeric;
  v_iva numeric;
  v_total numeric;
BEGIN
  IF p_tipo_linha IS NULL OR p_tipo_linha NOT IN ('quantidade', 'verba_global') THEN
    RAISE EXCEPTION 'Tipo de linha inválido' USING ERRCODE = '22023';
  END IF;
  IF p_modo_preco IS NULL OR p_modo_preco NOT IN ('com_iva', 'sem_iva') THEN
    RAISE EXCEPTION 'Modo de preço inválido' USING ERRCODE = '22023';
  END IF;
  IF p_taxa_iva IS NULL OR p_taxa_iva < 0 OR p_taxa_iva > 100 THEN
    RAISE EXCEPTION 'Taxa de IVA inválida' USING ERRCODE = '22023';
  END IF;

  IF p_tipo_linha = 'quantidade' THEN
    IF p_quantidade IS NULL OR p_quantidade <= 0
       OR p_unidade IS NULL OR length(btrim(p_unidade)) = 0
       OR p_preco_unitario IS NULL OR p_preco_unitario < 0
       OR p_valor_global IS NOT NULL THEN
      RAISE EXCEPTION 'Linha por quantidade incompleta ou inválida' USING ERRCODE = '22023';
    END IF;
    v_bruto := round(p_quantidade * p_preco_unitario, 2);
  ELSE
    IF p_valor_global IS NULL OR p_valor_global < 0
       OR p_quantidade IS NOT NULL OR p_unidade IS NOT NULL
       OR p_preco_unitario IS NOT NULL THEN
      RAISE EXCEPTION 'Verba global incompleta ou inválida' USING ERRCODE = '22023';
    END IF;
    v_bruto := round(p_valor_global, 2);
  END IF;

  IF (p_desconto_tipo IS NULL) <> (p_desconto_valor IS NULL) THEN
    RAISE EXCEPTION 'Tipo e valor de desconto têm de ser indicados em conjunto' USING ERRCODE = '22023';
  END IF;
  IF p_desconto_tipo IS NOT NULL THEN
    IF p_desconto_tipo = 'percentagem' THEN
      IF p_desconto_valor < 0 OR p_desconto_valor > 100 THEN
        RAISE EXCEPTION 'Percentagem de desconto fora do intervalo 0-100' USING ERRCODE = '22023';
      END IF;
      v_desconto := round(v_bruto * p_desconto_valor / 100, 2);
    ELSIF p_desconto_tipo = 'valor' THEN
      IF p_desconto_valor < 0 OR p_desconto_valor > v_bruto THEN
        RAISE EXCEPTION 'Desconto fixo inválido ou superior ao valor da linha' USING ERRCODE = '22023';
      END IF;
      v_desconto := round(p_desconto_valor, 2);
    ELSE
      RAISE EXCEPTION 'Tipo de desconto inválido' USING ERRCODE = '22023';
    END IF;
  END IF;

  v_liquido := v_bruto - v_desconto;
  IF p_modo_preco = 'com_iva' THEN
    v_total := v_liquido;
    v_base := round(v_liquido / (1 + p_taxa_iva / 100), 2);
    v_iva := v_total - v_base;
  ELSE
    v_base := round(v_liquido, 2);
    v_iva := round(v_base * p_taxa_iva / 100, 2);
    v_total := v_base + v_iva;
  END IF;

  RETURN QUERY SELECT v_bruto, v_desconto, v_base, p_taxa_iva, v_iva, v_total;
END;
$function$;

REVOKE ALL ON FUNCTION private.works_calculate_budget_line(
  text, numeric, text, numeric, numeric, text, numeric, text, numeric
) FROM PUBLIC, anon;

CREATE OR REPLACE FUNCTION private.works_create_budget(
  p_workspace_id uuid,
  p_obra_id uuid,
  p_titulo text,
  p_tipo text,
  p_entidade_proponente text,
  p_modo_preco text,
  p_taxa_iva_predefinida_id uuid,
  p_linhas jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_budget_id uuid;
  v_version_id uuid;
  v_item jsonb;
  v_line_order integer := 0;
  v_rate_id uuid;
  v_rate numeric(7,4);
  v_line_mode text;
  v_line_type text;
  v_quantity numeric(14,4);
  v_unit text;
  v_unit_price numeric(14,4);
  v_global numeric(14,2);
  v_discount_type text;
  v_discount_value numeric(14,4);
  v_calc record;
  v_base_total numeric(14,2) := 0;
  v_vat_total numeric(14,2) := 0;
  v_gross_total numeric(14,2) := 0;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória' USING ERRCODE = '42501';
  END IF;
  IF p_workspace_id IS NULL OR p_obra_id IS NULL
     OR NOT private.obras_can_write(p_workspace_id) THEN
    RAISE EXCEPTION 'Sem permissão para criar orçamento nesta obra' USING ERRCODE = '42501';
  END IF;
  IF p_titulo IS NULL OR length(btrim(p_titulo)) = 0 THEN
    RAISE EXCEPTION 'O título do orçamento é obrigatório' USING ERRCODE = '22023';
  END IF;
  IF p_tipo IS NULL OR p_tipo NOT IN ('inicial','revisao','alternativo','trabalhos_adicionais','trabalhos_a_menos') THEN
    RAISE EXCEPTION 'Tipo de orçamento inválido' USING ERRCODE = '22023';
  END IF;
  IF p_modo_preco IS NULL OR p_modo_preco NOT IN ('com_iva','sem_iva') THEN
    RAISE EXCEPTION 'Modo de preço inválido' USING ERRCODE = '22023';
  END IF;
  IF p_linhas IS NULL OR jsonb_typeof(p_linhas) <> 'array' THEN
    RAISE EXCEPTION 'As linhas do orçamento têm de ser uma lista' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(p_linhas) = 0 THEN
    RAISE EXCEPTION 'O orçamento tem de conter pelo menos uma linha' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.obras o
    WHERE o.id = p_obra_id AND o.workspace_id = p_workspace_id
  ) THEN
    RAISE EXCEPTION 'Obra inexistente neste workspace' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.obras_orcamentos (
    workspace_id, obra_id, titulo, tipo, origem, entidade_proponente, created_by
  ) VALUES (
    p_workspace_id, p_obra_id, btrim(p_titulo), p_tipo, 'manual',
    NULLIF(btrim(p_entidade_proponente), ''), v_actor
  ) RETURNING id INTO v_budget_id;

  INSERT INTO public.obras_orcamento_versoes (
    orcamento_id, workspace_id, obra_id, numero_versao, estado,
    modo_preco, taxa_iva_predefinida_id, moeda, created_by
  ) VALUES (
    v_budget_id, p_workspace_id, p_obra_id, 1, 'rascunho',
    p_modo_preco, p_taxa_iva_predefinida_id, 'EUR', v_actor
  ) RETURNING id INTO v_version_id;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_linhas)
  LOOP
    v_line_type := COALESCE(NULLIF(v_item->>'tipo_linha', ''), 'quantidade');
    v_line_mode := COALESCE(NULLIF(v_item->>'modo_preco', ''), p_modo_preco);
    v_quantity := NULLIF(v_item->>'quantidade', '')::numeric;
    v_unit := NULLIF(v_item->>'unidade', '');
    v_unit_price := NULLIF(v_item->>'preco_unitario', '')::numeric;
    v_global := NULLIF(v_item->>'valor_global', '')::numeric;
    v_discount_type := NULLIF(v_item->>'desconto_tipo', '');
    v_discount_value := NULLIF(v_item->>'desconto_valor', '')::numeric;
    v_rate_id := COALESCE(NULLIF(v_item->>'taxa_iva_id', '')::uuid, p_taxa_iva_predefinida_id);

    IF v_rate_id IS NULL THEN
      RAISE EXCEPTION 'Cada linha tem de ter uma taxa de IVA configurada (incluindo taxa zero)' USING ERRCODE = '22023';
    END IF;
    SELECT t.taxa INTO v_rate
    FROM public.obras_taxas_iva t
    WHERE t.id = v_rate_id
      AND t.activa
      AND t.vigente_desde <= CURRENT_DATE
      AND (t.vigente_ate IS NULL OR t.vigente_ate >= CURRENT_DATE);
    IF NOT FOUND THEN
      RAISE EXCEPTION 'A taxa de IVA indicada não está activa ou vigente' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_calc
    FROM private.works_calculate_budget_line(
      v_line_type, v_quantity, v_unit, v_unit_price, v_global,
      v_discount_type, v_discount_value, v_line_mode, v_rate
    );

    IF NULLIF(btrim(v_item->>'descricao'), '') IS NULL THEN
      RAISE EXCEPTION 'A descrição da linha é obrigatória' USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.obras_orcamento_linhas (
      orcamento_versao_id, workspace_id, obra_id, ordem, referencia,
      descricao, rubrica, tipo_linha, quantidade, unidade, preco_unitario,
      valor_global, desconto_tipo, desconto_valor, modo_preco, taxa_iva_id,
      valor_antes_desconto, valor_desconto, base_tributavel, taxa_iva,
      valor_iva, total_com_iva, created_by
    ) VALUES (
      v_version_id, p_workspace_id, p_obra_id, v_line_order,
      NULLIF(v_item->>'referencia', ''),
      btrim(v_item->>'descricao'),
      NULLIF(v_item->>'rubrica', ''),
      v_line_type, v_quantity, v_unit, v_unit_price, v_global,
      v_discount_type, v_discount_value, v_line_mode, v_rate_id,
      v_calc.valor_antes_desconto, v_calc.valor_desconto,
      v_calc.base_tributavel, v_calc.taxa_iva, v_calc.valor_iva,
      v_calc.total_com_iva, v_actor
    );

    v_base_total := v_base_total + v_calc.base_tributavel;
    v_vat_total := v_vat_total + v_calc.valor_iva;
    v_gross_total := v_gross_total + v_calc.total_com_iva;
    v_line_order := v_line_order + 1;
  END LOOP;

  UPDATE public.obras_orcamento_versoes
  SET base_tributavel = v_base_total,
      total_iva = v_vat_total,
      total_com_iva = v_gross_total
  WHERE id = v_version_id;

  UPDATE public.obras_orcamentos
  SET current_version_id = v_version_id
  WHERE id = v_budget_id;

  INSERT INTO public.obras_orcamento_eventos (
    orcamento_id, versao_id, workspace_id, obra_id,
    tipo_evento, actor_id, dados_novos, resumo
  ) VALUES (
    v_budget_id, v_version_id, p_workspace_id, p_obra_id,
    'criado', v_actor,
    jsonb_build_object(
      'titulo', btrim(p_titulo),
      'linhas', v_line_order,
      'base_tributavel', v_base_total,
      'total_iva', v_vat_total,
      'total_com_iva', v_gross_total
    ),
    'Orçamento criado em rascunho'
  );

  RETURN v_budget_id;
END;
$function$;

REVOKE ALL ON FUNCTION private.works_create_budget(
  uuid, uuid, text, text, text, text, uuid, jsonb
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.works_create_budget(
  uuid, uuid, text, text, text, text, uuid, jsonb
) TO authenticated;

CREATE OR REPLACE FUNCTION public.works_create_budget(
  p_workspace_id uuid,
  p_obra_id uuid,
  p_titulo text,
  p_tipo text,
  p_entidade_proponente text,
  p_modo_preco text,
  p_taxa_iva_predefinida_id uuid,
  p_linhas jsonb
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.works_create_budget(
    p_workspace_id, p_obra_id, p_titulo, p_tipo, p_entidade_proponente,
    p_modo_preco, p_taxa_iva_predefinida_id, p_linhas
  );
$function$;

REVOKE ALL ON FUNCTION public.works_create_budget(
  uuid, uuid, text, text, text, text, uuid, jsonb
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.works_create_budget(
  uuid, uuid, text, text, text, text, uuid, jsonb
) TO authenticated;

COMMENT ON FUNCTION public.works_create_budget(
  uuid, uuid, text, text, text, text, uuid, jsonb
) IS 'Cria atomicamente um orçamento em rascunho, a primeira versão, linhas calculadas no servidor e evento de auditoria.';

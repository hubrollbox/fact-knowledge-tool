-- FKT Works internal cost decomposition: authorised write path and version-safe editing.
-- Authenticated users never receive direct INSERT/UPDATE/DELETE on the costs table.
-- Only write-capable workspace members explicitly assigned as contractor may manage costs.
CREATE OR REPLACE FUNCTION private.works_budget_change_is_material(
  p_before jsonb,
  p_after jsonb
)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $function$
  SELECT
    (COALESCE(p_before, '{}'::jsonb) - 'linhas')
      IS DISTINCT FROM
    (COALESCE(p_after, '{}'::jsonb) - 'linhas')
    OR
    COALESCE((
      SELECT jsonb_agg(item - ARRAY[
        'id','orcamento_versao_id','workspace_id','obra_id',
        'referencia','rubrica','custos','created_by','created_at'
      ] ORDER BY ord)
      FROM jsonb_array_elements(COALESCE(p_before->'linhas', '[]'::jsonb))
        WITH ORDINALITY AS old_lines(item, ord)
    ), '[]'::jsonb)
      IS DISTINCT FROM
    COALESCE((
      SELECT jsonb_agg(item - ARRAY[
        'id','orcamento_versao_id','workspace_id','obra_id',
        'referencia','rubrica','custos','created_by','created_at'
      ] ORDER BY ord)
      FROM jsonb_array_elements(COALESCE(p_after->'linhas', '[]'::jsonb))
        WITH ORDINALITY AS new_lines(item, ord)
    ), '[]'::jsonb);
$function$;


REVOKE ALL ON FUNCTION private.works_budget_change_is_material(jsonb,jsonb) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.works_can_manage_internal_costs(p_workspace_id uuid, p_obra_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
  SELECT auth.uid() IS NOT NULL
    AND private.obras_can_write(p_workspace_id)
    AND EXISTS (
      SELECT 1 FROM public.obras_perfis_profissionais p
      WHERE p.workspace_id = p_workspace_id AND p.obra_id = p_obra_id
        AND p.user_id = auth.uid() AND p.perfil = 'empreiteiro'
    );
$function$;
REVOKE ALL ON FUNCTION private.works_can_manage_internal_costs(uuid,uuid) FROM PUBLIC, anon;

CREATE OR REPLACE FUNCTION private.works_insert_budget_line_costs(
  p_line_id uuid, p_workspace_id uuid, p_obra_id uuid, p_costs jsonb
)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_item jsonb; v_category text; v_description text; v_quantity numeric(14,4);
  v_unit text; v_unit_cost numeric(14,4); v_order integer := 0; v_count integer := 0;
BEGIN
  IF p_costs IS NULL THEN RETURN 0; END IF;
  IF jsonb_typeof(p_costs) <> 'array' THEN
    RAISE EXCEPTION 'A decomposição de custos tem de ser uma lista' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(p_costs) = 0 THEN RETURN 0; END IF;
  IF NOT private.works_can_manage_internal_costs(p_workspace_id, p_obra_id) THEN
    RAISE EXCEPTION 'Só o empreiteiro designado com permissões de edição pode gerir custos internos' USING ERRCODE = '42501';
  END IF;
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_costs)
  LOOP
    v_category := NULLIF(v_item->>'categoria', '');
    v_description := NULLIF(btrim(v_item->>'descricao'), '');
    v_quantity := NULLIF(v_item->>'quantidade', '')::numeric;
    v_unit := NULLIF(btrim(v_item->>'unidade'), '');
    v_unit_cost := NULLIF(v_item->>'custo_unitario', '')::numeric;
    IF v_category IS NULL OR v_category NOT IN ('materiais','mao_de_obra','equipamentos','outros') THEN
      RAISE EXCEPTION 'Categoria de custo interno inválida' USING ERRCODE = '22023';
    END IF;
    IF v_description IS NULL THEN
      RAISE EXCEPTION 'A descrição de cada custo interno é obrigatória' USING ERRCODE = '22023';
    END IF;
    IF v_quantity IS NOT NULL AND v_quantity <= 0 THEN
      RAISE EXCEPTION 'A quantidade do custo interno tem de ser superior a zero' USING ERRCODE = '22023';
    END IF;
    IF v_unit_cost IS NULL OR v_unit_cost < 0 THEN
      RAISE EXCEPTION 'O custo unitário tem de ser igual ou superior a zero' USING ERRCODE = '22023';
    END IF;
    INSERT INTO public.obras_orcamento_custos (
      linha_id, workspace_id, obra_id, categoria, descricao, quantidade,
      unidade, custo_unitario, custo_total, ordem, created_by
    ) VALUES (
      p_line_id, p_workspace_id, p_obra_id, v_category, v_description, v_quantity,
      v_unit, v_unit_cost, round(COALESCE(v_quantity, 1) * v_unit_cost, 2), v_order, auth.uid()
    );
    v_order := v_order + 1; v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$function$;
REVOKE ALL ON FUNCTION private.works_insert_budget_line_costs(uuid,uuid,uuid,jsonb) FROM PUBLIC, anon;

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
  v_line_id uuid;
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
    ) RETURNING id INTO v_line_id;

    PERFORM private.works_insert_budget_line_costs(
      v_line_id, p_workspace_id, p_obra_id, v_item->'custos'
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


CREATE OR REPLACE FUNCTION private.works_save_budget_version(
  p_workspace_id uuid,
  p_obra_id uuid,
  p_orcamento_id uuid,
  p_titulo text,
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
  v_budget public.obras_orcamentos%ROWTYPE;
  v_previous public.obras_orcamento_versoes%ROWTYPE;
  v_version_id uuid;
  v_line_id uuid;
  v_version_number integer;
  v_create_version boolean := false;
  v_is_material boolean := true;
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
  v_before jsonb;
  v_after jsonb;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória' USING ERRCODE = '42501';
  END IF;
  IF p_workspace_id IS NULL OR p_obra_id IS NULL
     OR NOT private.obras_can_write(p_workspace_id) THEN
    RAISE EXCEPTION 'Sem permissão para alterar este orçamento' USING ERRCODE = '42501';
  END IF;
  IF p_titulo IS NULL OR length(btrim(p_titulo)) = 0 THEN
    RAISE EXCEPTION 'O título do orçamento é obrigatório' USING ERRCODE = '22023';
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

  SELECT * INTO v_budget
  FROM public.obras_orcamentos b
  WHERE b.id = p_orcamento_id
    AND b.workspace_id = p_workspace_id
    AND b.obra_id = p_obra_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Orçamento não encontrado nesta obra' USING ERRCODE = 'P0002';
  END IF;
  IF v_budget.current_version_id IS NULL THEN
    RAISE EXCEPTION 'O orçamento não tem uma versão actual' USING ERRCODE = '23514';
  END IF;

  SELECT * INTO v_previous
  FROM public.obras_orcamento_versoes v
  WHERE v.id = v_budget.current_version_id
    AND v.orcamento_id = p_orcamento_id
    AND v.workspace_id = p_workspace_id
    AND v.obra_id = p_obra_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'A versão actual do orçamento não foi encontrada' USING ERRCODE = '23514';
  END IF;
  IF v_previous.estado IN ('submetido','pendente_aprovacao') THEN
    RAISE EXCEPTION 'Não é possível editar uma versão submetida ou pendente de aprovação' USING ERRCODE = '23514';
  END IF;
  IF v_previous.estado NOT IN ('rascunho','aprovado','rejeitado','substituido') THEN
    RAISE EXCEPTION 'O estado actual não permite criar ou editar uma versão' USING ERRCODE = '23514';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.obras_orcamento_linhas l
    JOIN public.obras_orcamento_custos c
      ON c.linha_id = l.id AND c.workspace_id = l.workspace_id AND c.obra_id = l.obra_id
    WHERE l.orcamento_versao_id = v_previous.id
      AND l.workspace_id = p_workspace_id AND l.obra_id = p_obra_id
  ) AND NOT private.works_can_manage_internal_costs(p_workspace_id, p_obra_id) THEN
    RAISE EXCEPTION 'Esta versão contém custos internos. Só o empreiteiro designado pode editar linhas e custos em conjunto.' USING ERRCODE = '42501';
  END IF;

  v_before := jsonb_build_object(
    'titulo', COALESCE(v_previous.titulo, v_budget.titulo),
    'entidade_proponente', v_previous.entidade_proponente,
    'modo_preco', v_previous.modo_preco,
    'taxa_iva_predefinida_id', v_previous.taxa_iva_predefinida_id,
    'base_tributavel', v_previous.base_tributavel,
    'total_iva', v_previous.total_iva,
    'total_com_iva', v_previous.total_com_iva,
    'linhas', COALESCE((
      SELECT jsonb_agg(
        (to_jsonb(l) - 'created_by' - 'created_at') || jsonb_build_object(
          'custos', COALESCE((
            SELECT jsonb_agg(to_jsonb(c) - 'created_by' - 'created_at' ORDER BY c.ordem)
            FROM public.obras_orcamento_custos c
            WHERE c.linha_id = l.id AND c.workspace_id = l.workspace_id AND c.obra_id = l.obra_id
          ), '[]'::jsonb)
        ) ORDER BY l.ordem
      )
      FROM public.obras_orcamento_linhas l
      WHERE l.orcamento_versao_id = v_previous.id
        AND l.workspace_id = p_workspace_id
        AND l.obra_id = p_obra_id
    ), '[]'::jsonb)
  );

  v_create_version := v_previous.estado <> 'rascunho';
  IF v_create_version THEN
    SELECT COALESCE(max(v.numero_versao), 0) + 1 INTO v_version_number
    FROM public.obras_orcamento_versoes v
    WHERE v.orcamento_id = p_orcamento_id
      AND v.workspace_id = p_workspace_id
      AND v.obra_id = p_obra_id;

    INSERT INTO public.obras_orcamento_versoes (
      orcamento_id, workspace_id, obra_id, numero_versao,
      versao_anterior_id, estado, modo_preco, taxa_iva_predefinida_id,
      moeda, validade, prazo, condicoes_comerciais, titulo, entidade_proponente, created_by
    ) VALUES (
      p_orcamento_id, p_workspace_id, p_obra_id, v_version_number,
      v_previous.id, 'rascunho', p_modo_preco, p_taxa_iva_predefinida_id,
      'EUR', v_previous.validade, v_previous.prazo,
      v_previous.condicoes_comerciais, btrim(p_titulo), NULLIF(btrim(p_entidade_proponente), ''), v_actor
    ) RETURNING id INTO v_version_id;
  ELSE
    v_version_id := v_previous.id;
    UPDATE public.obras_orcamento_versoes
    SET modo_preco = p_modo_preco,
        taxa_iva_predefinida_id = p_taxa_iva_predefinida_id,
        titulo = btrim(p_titulo),
        entidade_proponente = NULLIF(btrim(p_entidade_proponente), '')
    WHERE id = v_version_id
      AND orcamento_id = p_orcamento_id
      AND workspace_id = p_workspace_id
      AND obra_id = p_obra_id;
  END IF;

  IF p_taxa_iva_predefinida_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.obras_taxas_iva t
    WHERE t.id = p_taxa_iva_predefinida_id
      AND t.activa
      AND t.vigente_desde <= CURRENT_DATE
      AND (t.vigente_ate IS NULL OR t.vigente_ate >= CURRENT_DATE)
  ) THEN
    RAISE EXCEPTION 'A taxa de IVA predefinida não está activa ou vigente' USING ERRCODE = '22023';
  END IF;

  DELETE FROM public.obras_orcamento_linhas l
  WHERE l.orcamento_versao_id = v_version_id
    AND l.workspace_id = p_workspace_id
    AND l.obra_id = p_obra_id;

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
      RAISE EXCEPTION 'Cada linha tem de ter uma taxa de IVA configurada' USING ERRCODE = '22023';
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
    IF NULLIF(btrim(v_item->>'descricao'), '') IS NULL THEN
      RAISE EXCEPTION 'A descrição da linha é obrigatória' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_calc
    FROM private.works_calculate_budget_line(
      v_line_type, v_quantity, v_unit, v_unit_price, v_global,
      v_discount_type, v_discount_value, v_line_mode, v_rate
    );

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
    ) RETURNING id INTO v_line_id;

    PERFORM private.works_insert_budget_line_costs(
      v_line_id, p_workspace_id, p_obra_id, v_item->'custos'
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
  WHERE id = v_version_id
    AND orcamento_id = p_orcamento_id
    AND workspace_id = p_workspace_id
    AND obra_id = p_obra_id;

  v_after := jsonb_build_object(
    'titulo', btrim(p_titulo),
    'entidade_proponente', NULLIF(btrim(p_entidade_proponente), ''),
    'modo_preco', p_modo_preco,
    'taxa_iva_predefinida_id', p_taxa_iva_predefinida_id,
    'base_tributavel', v_base_total,
    'total_iva', v_vat_total,
    'total_com_iva', v_gross_total,
    'linhas', COALESCE((
      SELECT jsonb_agg(
        (to_jsonb(l) - 'created_by' - 'created_at') || jsonb_build_object(
          'custos', COALESCE((
            SELECT jsonb_agg(to_jsonb(c) - 'created_by' - 'created_at' ORDER BY c.ordem)
            FROM public.obras_orcamento_custos c
            WHERE c.linha_id = l.id AND c.workspace_id = l.workspace_id AND c.obra_id = l.obra_id
          ), '[]'::jsonb)
        ) ORDER BY l.ordem
      )
      FROM public.obras_orcamento_linhas l
      WHERE l.orcamento_versao_id = v_version_id
        AND l.workspace_id = p_workspace_id
        AND l.obra_id = p_obra_id
    ), '[]'::jsonb)
  );

  v_is_material := private.works_budget_change_is_material(v_before, v_after)
    OR v_previous.estado <> 'aprovado';

  IF v_create_version AND NOT v_is_material THEN
    UPDATE public.obras_orcamento_versoes
    SET estado = 'aprovado',
        aprovacao_herdada_de_versao_id = v_previous.id
    WHERE id = v_version_id
      AND orcamento_id = p_orcamento_id
      AND workspace_id = p_workspace_id
      AND obra_id = p_obra_id;
  END IF;

  UPDATE public.obras_orcamentos
  SET titulo = btrim(p_titulo),
      entidade_proponente = NULLIF(btrim(p_entidade_proponente), ''),
      current_version_id = v_version_id,
      approved_version_id = CASE WHEN v_create_version AND NOT v_is_material THEN v_version_id ELSE approved_version_id END,
      updated_at = clock_timestamp()
  WHERE id = p_orcamento_id
    AND workspace_id = p_workspace_id
    AND obra_id = p_obra_id;

  INSERT INTO public.obras_orcamento_eventos (
    orcamento_id, versao_id, workspace_id, obra_id,
    tipo_evento, actor_id, dados_anteriores, dados_novos, resumo
  ) VALUES (
    p_orcamento_id, v_version_id, p_workspace_id, p_obra_id,
    CASE WHEN v_create_version THEN 'nova_versao' ELSE 'linha_alterada' END,
    v_actor, v_before, v_after,
    CASE WHEN v_create_version
      THEN 'Nova versão de orçamento criada; a versão aprovada anterior permanece preservada'
      ELSE 'Rascunho de orçamento actualizado com histórico de alterações'
    END
  );

  IF v_create_version THEN
    INSERT INTO public.obras_orcamento_eventos (
      orcamento_id, versao_id, workspace_id, obra_id,
      tipo_evento, actor_id, dados_anteriores, dados_novos, resumo
    ) VALUES (
      p_orcamento_id, v_version_id, p_workspace_id, p_obra_id,
      CASE WHEN v_is_material THEN 'alteracao_material' ELSE 'alteracao_nao_material' END,
      v_actor, v_before, v_after,
      CASE WHEN v_is_material
        THEN 'Alteração material; é necessária nova aprovação'
        ELSE 'Alteração limitada a referência/rubrica interna; aprovação comercial anterior herdada sem nova decisão'
      END
    );
  END IF;

  RETURN v_version_id;
END;
$function$;

REVOKE ALL ON FUNCTION private.works_save_budget_version(uuid, uuid, uuid, text, text, text, uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.works_save_budget_version(uuid, uuid, uuid, text, text, text, uuid, jsonb) TO authenticated;


CREATE OR REPLACE FUNCTION public.works_save_budget_version(
  p_workspace_id uuid,
  p_obra_id uuid,
  p_orcamento_id uuid,
  p_titulo text,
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
  SELECT private.works_save_budget_version(
    p_workspace_id, p_obra_id, p_orcamento_id, p_titulo,
    p_entidade_proponente, p_modo_preco, p_taxa_iva_predefinida_id, p_linhas
  );
$function$;

REVOKE ALL ON FUNCTION public.works_save_budget_version(uuid, uuid, uuid, text, text, text, uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.works_save_budget_version(uuid, uuid, uuid, text, text, text, uuid, jsonb) TO authenticated;


COMMENT ON FUNCTION public.works_create_budget(uuid,uuid,text,text,text,text,uuid,jsonb)
IS 'Cria atomicamente um orçamento, linhas calculadas e decomposição de custos internos autorizada ao empreiteiro designado.';
COMMENT ON FUNCTION public.works_save_budget_version(uuid,uuid,uuid,text,text,text,uuid,jsonb)
IS 'Edita um rascunho ou cria nova versão, preservando a decomposição de custos internos e o histórico.';

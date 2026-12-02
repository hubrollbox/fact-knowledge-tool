-- FKT Works: explicitly confirm an imported XLSX or PDF as a budget in one transaction.
-- The original document version and import record must already exist.
-- This migration is source-only; do not apply to the remote database here.

CREATE OR REPLACE FUNCTION private.works_confirm_budget_import(
  p_workspace_id uuid,
  p_obra_id uuid,
  p_importacao_id uuid,
  p_confirmacao_humana boolean,
  p_titulo text,
  p_tipo text,
  p_entidade_proponente text,
  p_modo_preco text,
  p_taxa_iva_predefinida_id uuid,
  p_linhas jsonb,
  p_dados_extraidos jsonb,
  p_relatorio_validacao jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_import public.obras_orcamento_importacoes%ROWTYPE;
  v_budget_id uuid;
  v_line jsonb;
  v_line_order integer := 0;
  v_source_subtotal numeric;
  v_source_vat_mode text;
  v_source_vat_rate numeric;
  v_actual_base numeric;
  v_actual_gross numeric;
  v_actual_rate numeric;
  v_source_total numeric := 0;
  v_actual_total numeric := 0;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória' USING ERRCODE = '42501';
  END IF;
  IF p_confirmacao_humana IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'É necessária confirmação humana explícita para criar o orçamento' USING ERRCODE = '42501';
  END IF;
  IF p_workspace_id IS NULL OR p_obra_id IS NULL
     OR NOT private.obras_can_write(p_workspace_id) THEN
    RAISE EXCEPTION 'Sem permissão para confirmar importações nesta obra' USING ERRCODE = '42501';
  END IF;
  IF p_linhas IS NULL OR jsonb_typeof(p_linhas) <> 'array' OR jsonb_array_length(p_linhas) = 0 THEN
    RAISE EXCEPTION 'A importação tem de conter pelo menos uma linha válida' USING ERRCODE = '22023';
  END IF;
  IF p_dados_extraidos IS NULL OR jsonb_typeof(p_dados_extraidos) <> 'object'
     OR p_relatorio_validacao IS NULL OR jsonb_typeof(p_relatorio_validacao) <> 'object' THEN
    RAISE EXCEPTION 'Os dados extraídos e o relatório de validação têm de ser objectos JSON' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_import
  FROM public.obras_orcamento_importacoes i
  WHERE i.id = p_importacao_id
    AND i.workspace_id = p_workspace_id
    AND i.obra_id = p_obra_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Registo de importação não encontrado nesta obra' USING ERRCODE = 'P0002';
  END IF;
  IF v_import.estado NOT IN ('recebido', 'extraido', 'em_validacao')
     OR v_import.orcamento_id IS NOT NULL
     OR v_import.orcamento_versao_id IS NOT NULL
     OR v_import.confirmed_at IS NOT NULL THEN
    RAISE EXCEPTION 'Esta importação já foi confirmada ou não está num estado confirmável' USING ERRCODE = '23514';
  END IF;
  -- The existing budget RPC validates every line, resolves active VAT rates,
  -- calculates all totals server-side and writes the initial draft atomically.
  -- Any reconciliation exception below rolls back this entire transaction.
  v_budget_id := private.works_create_budget(
    p_workspace_id,
    p_obra_id,
    p_titulo,
    p_tipo,
    p_entidade_proponente,
    p_modo_preco,
    p_taxa_iva_predefinida_id,
    p_linhas
  );

  UPDATE public.obras_orcamentos
  SET origem = 'importacao'
  WHERE id = v_budget_id
    AND workspace_id = p_workspace_id
    AND obra_id = p_obra_id;

  UPDATE public.obras_orcamento_importacoes
  SET estado = 'confirmado',
      orcamento_id = v_budget_id,
      orcamento_versao_id = (
        SELECT b.current_version_id
        FROM public.obras_orcamentos b
        WHERE b.id = v_budget_id
          AND b.workspace_id = p_workspace_id
          AND b.obra_id = p_obra_id
      ),
      dados_extraidos = p_dados_extraidos,
      relatorio_validacao = p_relatorio_validacao,
      confirmed_at = clock_timestamp()
  WHERE id = p_importacao_id
    AND workspace_id = p_workspace_id
    AND obra_id = p_obra_id;

  -- Reconcile source values against server-calculated results. Client-side
  -- validation is advisory only and is never trusted for financial acceptance.
  FOR v_line IN SELECT value FROM jsonb_array_elements(p_linhas)
  LOOP
    v_source_subtotal := NULLIF(v_line->>'subtotal_origem', '')::numeric;
    v_source_vat_mode := NULLIF(v_line->>'modo_iva_origem', '');
    v_source_vat_rate := NULLIF(v_line->>'taxa_iva_origem', '')::numeric;
    v_actual_base := NULL;
    v_actual_gross := NULL;
    v_actual_rate := NULL;

    SELECT l.base_tributavel, l.total_com_iva, l.taxa_iva
    INTO v_actual_base, v_actual_gross, v_actual_rate
    FROM public.obras_orcamento_linhas l
    JOIN public.obras_orcamentos b ON b.current_version_id = l.orcamento_versao_id
    WHERE b.id = v_budget_id
      AND b.workspace_id = p_workspace_id
      AND b.obra_id = p_obra_id
      AND l.ordem = v_line_order;

    IF v_source_subtotal IS NOT NULL THEN
      IF v_actual_base IS NULL OR v_actual_gross IS NULL THEN
        RAISE EXCEPTION 'Não foi possível recalcular a linha % no servidor', v_line_order + 1 USING ERRCODE = '22023';
      END IF;
      IF v_source_vat_mode IS NULL OR v_source_vat_mode NOT IN ('com_iva', 'sem_iva') THEN
        RAISE EXCEPTION 'A linha % tem subtotal de origem sem modo de IVA confirmado' , v_line_order + 1 USING ERRCODE = '22023';
      END IF;
      IF abs(round(v_source_subtotal, 2) - round(
        CASE WHEN v_source_vat_mode = 'com_iva' THEN v_actual_gross ELSE v_actual_base END, 2
      )) > 0.01 THEN
        RAISE EXCEPTION 'Subtotal divergente na linha %: confirme ou corrija os valores antes de importar', v_line_order + 1 USING ERRCODE = '22023';
      END IF;
      v_source_total := v_source_total + v_source_subtotal;
      v_actual_total := v_actual_total + CASE WHEN v_source_vat_mode = 'com_iva' THEN v_actual_gross ELSE v_actual_base END;
    END IF;

    IF v_source_vat_rate IS NOT NULL AND abs(v_source_vat_rate - v_actual_rate) > 0.0001 THEN
      RAISE EXCEPTION 'A taxa de IVA da linha % diverge da taxa seleccionada; resolva a divergência antes de importar', v_line_order + 1 USING ERRCODE = '22023';
    END IF;

    v_line_order := v_line_order + 1;
  END LOOP;

  IF abs(round(v_source_total, 2) - round(v_actual_total, 2)) > 0.01 THEN
    RAISE EXCEPTION 'Total da importação divergente: confirme ou corrija os valores antes de importar' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.obras_orcamento_eventos (
    orcamento_id, versao_id, workspace_id, obra_id,
    tipo_evento, actor_id, dados_novos, resumo
  )
  SELECT
    b.id, b.current_version_id, p_workspace_id, p_obra_id,
    'importado', v_actor,
    jsonb_build_object(
      'importacao_id', p_importacao_id,
      'documento_versao_id', v_import.documento_versao_id,
      'formato_origem', v_import.formato_origem,
      'linhas', jsonb_array_length(p_linhas)
    ),
    'Orçamento criado a partir de importação confirmada pelo utilizador'
  FROM public.obras_orcamentos b
  WHERE b.id = v_budget_id
    AND b.workspace_id = p_workspace_id
    AND b.obra_id = p_obra_id;

  RETURN v_budget_id;
END;
$function$;

REVOKE ALL ON FUNCTION private.works_confirm_budget_import(
  uuid, uuid, uuid, boolean, text, text, text, text, uuid, jsonb, jsonb, jsonb
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.works_confirm_budget_import(
  uuid, uuid, uuid, boolean, text, text, text, text, uuid, jsonb, jsonb, jsonb
) TO authenticated;

CREATE OR REPLACE FUNCTION public.works_confirm_budget_import(
  p_workspace_id uuid,
  p_obra_id uuid,
  p_importacao_id uuid,
  p_confirmacao_humana boolean,
  p_titulo text,
  p_tipo text,
  p_entidade_proponente text,
  p_modo_preco text,
  p_taxa_iva_predefinida_id uuid,
  p_linhas jsonb,
  p_dados_extraidos jsonb,
  p_relatorio_validacao jsonb
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.works_confirm_budget_import(
    p_workspace_id, p_obra_id, p_importacao_id, p_confirmacao_humana,
    p_titulo, p_tipo, p_entidade_proponente, p_modo_preco,
    p_taxa_iva_predefinida_id, p_linhas, p_dados_extraidos, p_relatorio_validacao
  );
$function$;

REVOKE ALL ON FUNCTION public.works_confirm_budget_import(
  uuid, uuid, uuid, boolean, text, text, text, text, uuid, jsonb, jsonb, jsonb
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.works_confirm_budget_import(
  uuid, uuid, uuid, boolean, text, text, text, text, uuid, jsonb, jsonb, jsonb
) TO authenticated;

COMMENT ON FUNCTION public.works_confirm_budget_import(
  uuid, uuid, uuid, boolean, text, text, text, text, uuid, jsonb, jsonb, jsonb
) IS 'Confirma explicitamente uma importação XLSX ou PDF e cria orçamento, versão, linhas calculadas, proveniência e evento de auditoria numa única transacção.';

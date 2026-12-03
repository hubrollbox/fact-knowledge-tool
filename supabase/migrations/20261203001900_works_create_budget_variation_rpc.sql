-- Create a variation budget and register its contract/evidence link atomically.
CREATE OR REPLACE FUNCTION private.works_create_budget_variation(
  p_workspace_id uuid,
  p_obra_id uuid,
  p_titulo text,
  p_tipo text,
  p_entidade_proponente text,
  p_modo_preco text,
  p_taxa_iva_predefinida_id uuid,
  p_linhas jsonb,
  p_versao_contratual_base_id uuid,
  p_justificacao text,
  p_documento_versao_ids uuid[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_orcamento_id uuid;
  v_versao_orcamento_id uuid;
BEGIN
  IF p_tipo NOT IN ('trabalhos_adicionais', 'trabalhos_a_menos') THEN
    RAISE EXCEPTION 'Tipo de variação inválido' USING ERRCODE = '22023';
  END IF;

  v_orcamento_id := private.works_create_budget(
    p_workspace_id, p_obra_id, p_titulo, p_tipo,
    p_entidade_proponente, p_modo_preco,
    p_taxa_iva_predefinida_id, p_linhas
  );

  SELECT b.current_version_id
    INTO v_versao_orcamento_id
  FROM public.obras_orcamentos b
  WHERE b.id = v_orcamento_id
    AND b.workspace_id = p_workspace_id
    AND b.obra_id = p_obra_id;

  IF v_versao_orcamento_id IS NULL THEN
    RAISE EXCEPTION 'Não foi possível obter a versão criada do orçamento' USING ERRCODE = '23514';
  END IF;

  PERFORM private.works_register_budget_variation(
    p_workspace_id, p_obra_id, p_versao_contratual_base_id,
    v_orcamento_id, v_versao_orcamento_id, p_justificacao,
    p_documento_versao_ids
  );

  RETURN v_orcamento_id;
END;
$function$;

REVOKE ALL ON FUNCTION private.works_create_budget_variation(
  uuid, uuid, text, text, text, text, uuid, jsonb, uuid, text, uuid[]
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.works_create_budget_variation(
  uuid, uuid, text, text, text, text, uuid, jsonb, uuid, text, uuid[]
) TO authenticated;

CREATE OR REPLACE FUNCTION public.works_create_budget_variation(
  p_workspace_id uuid,
  p_obra_id uuid,
  p_titulo text,
  p_tipo text,
  p_entidade_proponente text,
  p_modo_preco text,
  p_taxa_iva_predefinida_id uuid,
  p_linhas jsonb,
  p_versao_contratual_base_id uuid,
  p_justificacao text,
  p_documento_versao_ids uuid[]
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.works_create_budget_variation(
    p_workspace_id, p_obra_id, p_titulo, p_tipo,
    p_entidade_proponente, p_modo_preco,
    p_taxa_iva_predefinida_id, p_linhas,
    p_versao_contratual_base_id, p_justificacao,
    p_documento_versao_ids
  );
$function$;

REVOKE ALL ON FUNCTION public.works_create_budget_variation(
  uuid, uuid, text, text, text, text, uuid, jsonb, uuid, text, uuid[]
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.works_create_budget_variation(
  uuid, uuid, text, text, text, text, uuid, jsonb, uuid, text, uuid[]
) TO authenticated;

COMMENT ON FUNCTION public.works_create_budget_variation(
  uuid, uuid, text, text, text, text, uuid, jsonb, uuid, text, uuid[]
) IS 'Cria orçamento de trabalhos adicionais/a menos e regista a sua ligação à versão contratual aprovada e à evidência numa única transacção.';

-- FKT Works #139: explicit mapping for "less work" variation lines.
-- A variation line must identify the contractual base line it reduces/removes.
-- Consolidation is intentionally implemented in a later migration/RPC.
CREATE TABLE public.obras_orcamento_variacao_linhas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  variacao_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  obra_id uuid NOT NULL,
  linha_variacao_id uuid NOT NULL,
  linha_contratual_base_id uuid NOT NULL,
  operacao text NOT NULL CHECK (operacao IN ('reducao_parcial','eliminacao_integral')),
  quantidade_reduzir numeric(14,4),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT obras_orcamento_variacao_linhas_shape_check CHECK (
    (operacao = 'reducao_parcial' AND quantidade_reduzir IS NOT NULL AND quantidade_reduzir > 0)
    OR (operacao = 'eliminacao_integral' AND quantidade_reduzir IS NULL)
  ),
  CONSTRAINT obras_orcamento_variacao_linhas_variacao_fkey
    FOREIGN KEY (variacao_id, workspace_id, obra_id)
    REFERENCES public.obras_orcamento_variacoes(id, workspace_id, obra_id) ON DELETE RESTRICT,
  CONSTRAINT obras_orcamento_variacao_linhas_variation_line_fkey
    FOREIGN KEY (linha_variacao_id, workspace_id, obra_id)
    REFERENCES public.obras_orcamento_linhas(id, workspace_id, obra_id) ON DELETE RESTRICT,
  CONSTRAINT obras_orcamento_variacao_linhas_base_line_fkey
    FOREIGN KEY (linha_contratual_base_id, workspace_id, obra_id)
    REFERENCES public.obras_orcamento_linhas(id, workspace_id, obra_id) ON DELETE RESTRICT,
  CONSTRAINT obras_orcamento_variacao_linhas_variation_line_unique UNIQUE (linha_variacao_id),
  CONSTRAINT obras_orcamento_variacao_linhas_base_unique UNIQUE (variacao_id, linha_contratual_base_id)
);
CREATE INDEX obras_orcamento_variacao_linhas_base_idx
  ON public.obras_orcamento_variacao_linhas(workspace_id, obra_id, linha_contratual_base_id);

ALTER TABLE public.obras_orcamento_variacao_linhas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.obras_orcamento_variacao_linhas FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.obras_orcamento_variacao_linhas TO authenticated;
GRANT ALL ON TABLE public.obras_orcamento_variacao_linhas TO service_role;
CREATE POLICY obras_orcamento_variacao_linhas_read
  ON public.obras_orcamento_variacao_linhas
  FOR SELECT TO authenticated
  USING (private.obras_can_read(workspace_id));

CREATE OR REPLACE FUNCTION private.validar_obras_orcamento_variacao_linha()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_tipo_variacao text;
  v_versao_base_id uuid;
  v_versao_variacao_id uuid;
  v_linha_base_version_id uuid;
  v_linha_variacao public.obras_orcamento_linhas%ROWTYPE;
  v_linha_base public.obras_orcamento_linhas%ROWTYPE;
BEGIN
  SELECT v.tipo_variacao, v.versao_contratual_base_id, v.versao_orcamento_id
    INTO v_tipo_variacao, v_versao_base_id, v_versao_variacao_id
  FROM public.obras_orcamento_variacoes v
  WHERE v.id = NEW.variacao_id
    AND v.workspace_id = NEW.workspace_id
    AND v.obra_id = NEW.obra_id;
  IF NOT FOUND OR v_tipo_variacao <> 'trabalhos_a_menos' THEN
    RAISE EXCEPTION 'O mapeamento só é permitido numa variação de trabalhos a menos' USING ERRCODE = '23514';
  END IF;

  SELECT l.* INTO v_linha_variacao
  FROM public.obras_orcamento_linhas l
  WHERE l.id = NEW.linha_variacao_id
    AND l.workspace_id = NEW.workspace_id
    AND l.obra_id = NEW.obra_id
    AND l.orcamento_versao_id = v_versao_variacao_id;
  IF NOT FOUND OR v_linha_variacao.tipo_linha <> 'quantidade' THEN
    RAISE EXCEPTION 'A linha da variação tem de pertencer à versão da variação e ser quantificável' USING ERRCODE = '23514';
  END IF;

  SELECT l.* INTO v_linha_base
  FROM public.obras_orcamento_linhas l
  WHERE l.id = NEW.linha_contratual_base_id
    AND l.workspace_id = NEW.workspace_id
    AND l.obra_id = NEW.obra_id
    AND l.orcamento_versao_id = v_versao_base_id;
  IF NOT FOUND OR v_linha_base.tipo_linha <> 'quantidade' THEN
    RAISE EXCEPTION 'A linha-base tem de pertencer à versão contratual indicada e ser quantificável' USING ERRCODE = '23514';
  END IF;

  IF NEW.operacao = 'reducao_parcial'
     AND NEW.quantidade_reduzir >= v_linha_base.quantidade THEN
    RAISE EXCEPTION 'A redução parcial tem de ser inferior à quantidade contratual; use eliminação integral' USING ERRCODE = '23514';
  END IF;
  IF NEW.operacao = 'reducao_parcial'
     AND v_linha_variacao.quantidade IS DISTINCT FROM NEW.quantidade_reduzir THEN
    RAISE EXCEPTION 'A quantidade da linha da variação tem de coincidir com a redução declarada' USING ERRCODE = '23514';
  END IF;
  IF NEW.operacao = 'eliminacao_integral'
     AND v_linha_variacao.quantidade IS DISTINCT FROM v_linha_base.quantidade THEN
    RAISE EXCEPTION 'A linha de eliminação integral tem de reproduzir a quantidade total da linha-base' USING ERRCODE = '23514';
  END IF;
  IF v_linha_variacao.unidade IS DISTINCT FROM v_linha_base.unidade
     OR v_linha_variacao.preco_unitario IS DISTINCT FROM v_linha_base.preco_unitario
     OR v_linha_variacao.desconto_tipo IS DISTINCT FROM v_linha_base.desconto_tipo
     OR v_linha_variacao.desconto_valor IS DISTINCT FROM v_linha_base.desconto_valor
     OR v_linha_variacao.modo_preco IS DISTINCT FROM v_linha_base.modo_preco
     OR v_linha_variacao.taxa_iva_id IS DISTINCT FROM v_linha_base.taxa_iva_id
     OR v_linha_variacao.taxa_iva IS DISTINCT FROM v_linha_base.taxa_iva THEN
    RAISE EXCEPTION 'A variação a menos tem de preservar unidade, preço unitário, desconto e IVA da linha-base' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.validar_obras_orcamento_variacao_linha() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER obras_orcamento_variacao_linhas_validar
  BEFORE INSERT OR UPDATE ON public.obras_orcamento_variacao_linhas
  FOR EACH ROW EXECUTE FUNCTION private.validar_obras_orcamento_variacao_linha();

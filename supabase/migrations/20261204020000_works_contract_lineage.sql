-- FKT Works #139: preserve quantitative line identity across immutable contract versions.
-- This is a lineage contract only. Consolidation RPC and read-path integration follow separately.
CREATE TABLE public.obras_orcamento_linhas_linhagem (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  obra_id uuid NOT NULL,
  versao_origem_id uuid NOT NULL,
  versao_destino_id uuid NOT NULL,
  linha_origem_id uuid NOT NULL,
  linha_destino_id uuid,
  tipo_relacao text NOT NULL CHECK (
    tipo_relacao IN ('mantida','reduzida','redefinida','eliminada')
  ),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT obras_orcamento_linhas_linhagem_source_version_fkey
    FOREIGN KEY (versao_origem_id, workspace_id, obra_id)
    REFERENCES public.obras_orcamento_versoes(id, workspace_id, obra_id) ON DELETE RESTRICT,
  CONSTRAINT obras_orcamento_linhas_linhagem_target_version_fkey
    FOREIGN KEY (versao_destino_id, workspace_id, obra_id)
    REFERENCES public.obras_orcamento_versoes(id, workspace_id, obra_id) ON DELETE RESTRICT,
  CONSTRAINT obras_orcamento_linhas_linhagem_source_line_fkey
    FOREIGN KEY (linha_origem_id, workspace_id, obra_id)
    REFERENCES public.obras_orcamento_linhas(id, workspace_id, obra_id) ON DELETE RESTRICT,
  CONSTRAINT obras_orcamento_linhas_linhagem_target_line_fkey
    FOREIGN KEY (linha_destino_id, workspace_id, obra_id)
    REFERENCES public.obras_orcamento_linhas(id, workspace_id, obra_id) ON DELETE RESTRICT,
  CONSTRAINT obras_orcamento_linhas_linhagem_versions_different
    CHECK (versao_origem_id <> versao_destino_id),
  CONSTRAINT obras_orcamento_linhas_linhagem_target_shape
    CHECK (
      (tipo_relacao = 'eliminada' AND linha_destino_id IS NULL)
      OR (tipo_relacao <> 'eliminada' AND linha_destino_id IS NOT NULL)
    ),
  CONSTRAINT obras_orcamento_linhas_linhagem_source_unique
    UNIQUE (versao_destino_id, linha_origem_id)
);
CREATE UNIQUE INDEX obras_orcamento_linhas_linhagem_target_unique
  ON public.obras_orcamento_linhas_linhagem(versao_destino_id, linha_destino_id)
  WHERE linha_destino_id IS NOT NULL;
CREATE INDEX obras_orcamento_linhas_linhagem_source_idx
  ON public.obras_orcamento_linhas_linhagem(workspace_id, obra_id, linha_origem_id);
CREATE INDEX obras_orcamento_linhas_linhagem_target_idx
  ON public.obras_orcamento_linhas_linhagem(workspace_id, obra_id, linha_destino_id)
  WHERE linha_destino_id IS NOT NULL;

ALTER TABLE public.obras_orcamento_linhas_linhagem ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.obras_orcamento_linhas_linhagem FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.obras_orcamento_linhas_linhagem TO authenticated;
GRANT ALL ON TABLE public.obras_orcamento_linhas_linhagem TO service_role;
CREATE POLICY obras_orcamento_linhas_linhagem_read
  ON public.obras_orcamento_linhas_linhagem
  FOR SELECT TO authenticated
  USING (private.obras_can_read(workspace_id));

CREATE OR REPLACE FUNCTION private.validar_obras_orcamento_linhas_linhagem()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_source public.obras_orcamento_linhas%ROWTYPE;
  v_target public.obras_orcamento_linhas%ROWTYPE;
  v_source_version public.obras_orcamento_versoes%ROWTYPE;
  v_target_version public.obras_orcamento_versoes%ROWTYPE;
BEGIN
  SELECT * INTO v_source_version
  FROM public.obras_orcamento_versoes
  WHERE id = NEW.versao_origem_id
    AND workspace_id = NEW.workspace_id
    AND obra_id = NEW.obra_id
  FOR SHARE;
  IF NOT FOUND OR v_source_version.estado <> 'aprovado' THEN
    RAISE EXCEPTION 'A versão de origem da linhagem tem de estar aprovada' USING ERRCODE = '23514';
  END IF;

  SELECT * INTO v_target_version
  FROM public.obras_orcamento_versoes
  WHERE id = NEW.versao_destino_id
    AND workspace_id = NEW.workspace_id
    AND obra_id = NEW.obra_id
  FOR SHARE;
  IF NOT FOUND
     OR v_target_version.orcamento_id <> v_source_version.orcamento_id
     OR v_target_version.versao_anterior_id IS DISTINCT FROM v_source_version.id THEN
    RAISE EXCEPTION 'A versão de destino tem de ser a versão seguinte do mesmo orçamento' USING ERRCODE = '23514';
  END IF;

  SELECT * INTO v_source
  FROM public.obras_orcamento_linhas
  WHERE id = NEW.linha_origem_id
    AND workspace_id = NEW.workspace_id
    AND obra_id = NEW.obra_id
    AND orcamento_versao_id = NEW.versao_origem_id
  FOR SHARE;
  IF NOT FOUND OR v_source.tipo_linha <> 'quantidade' THEN
    RAISE EXCEPTION 'A linha de origem tem de ser quantitativa e pertencer à versão de origem' USING ERRCODE = '23514';
  END IF;

  IF NEW.tipo_relacao = 'eliminada' THEN
    IF NEW.linha_destino_id IS NOT NULL THEN
      RAISE EXCEPTION 'Uma linha eliminada não pode ter linha de destino' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  SELECT * INTO v_target
  FROM public.obras_orcamento_linhas
  WHERE id = NEW.linha_destino_id
    AND workspace_id = NEW.workspace_id
    AND obra_id = NEW.obra_id
    AND orcamento_versao_id = NEW.versao_destino_id
  FOR SHARE;
  IF NOT FOUND OR v_target.tipo_linha <> 'quantidade' THEN
    RAISE EXCEPTION 'A linha de destino tem de ser quantitativa e pertencer à versão de destino' USING ERRCODE = '23514';
  END IF;

  IF NEW.tipo_relacao = 'mantida' AND (
    v_target.quantidade IS DISTINCT FROM v_source.quantidade
    OR v_target.unidade IS DISTINCT FROM v_source.unidade
    OR v_target.preco_unitario IS DISTINCT FROM v_source.preco_unitario
    OR v_target.desconto_tipo IS DISTINCT FROM v_source.desconto_tipo
    OR v_target.desconto_valor IS DISTINCT FROM v_source.desconto_valor
    OR v_target.modo_preco IS DISTINCT FROM v_source.modo_preco
    OR v_target.taxa_iva_id IS DISTINCT FROM v_source.taxa_iva_id
    OR v_target.taxa_iva IS DISTINCT FROM v_source.taxa_iva
  ) THEN
    RAISE EXCEPTION 'Uma linha mantida tem de preservar quantidade e condições comerciais' USING ERRCODE = '23514';
  END IF;

  IF NEW.tipo_relacao = 'reduzida' AND (
    v_target.quantidade >= v_source.quantidade
    OR v_target.unidade IS DISTINCT FROM v_source.unidade
    OR v_target.preco_unitario IS DISTINCT FROM v_source.preco_unitario
    OR v_target.desconto_tipo IS DISTINCT FROM v_source.desconto_tipo
    OR v_target.desconto_valor IS DISTINCT FROM v_source.desconto_valor
    OR v_target.modo_preco IS DISTINCT FROM v_source.modo_preco
    OR v_target.taxa_iva_id IS DISTINCT FROM v_source.taxa_iva_id
    OR v_target.taxa_iva IS DISTINCT FROM v_source.taxa_iva
  ) THEN
    RAISE EXCEPTION 'Uma linha reduzida tem de diminuir quantidade e preservar as condições comerciais' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.validar_obras_orcamento_linhas_linhagem() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER obras_orcamento_linhas_linhagem_validar
  BEFORE INSERT OR UPDATE ON public.obras_orcamento_linhas_linhagem
  FOR EACH ROW EXECUTE FUNCTION private.validar_obras_orcamento_linhas_linhagem();

COMMENT ON TABLE public.obras_orcamento_linhas_linhagem IS
  'Relaciona linhas quantitativas entre versões contratuais consecutivas e imutáveis. Não altera medições ou execuções históricas.';
COMMENT ON COLUMN public.obras_orcamento_linhas_linhagem.tipo_relacao IS
  'mantida: identidade e condições preservadas; reduzida: menor quantidade com condições preservadas; redefinida: continuidade declarada com condições alteradas; eliminada: sem linha de destino.';

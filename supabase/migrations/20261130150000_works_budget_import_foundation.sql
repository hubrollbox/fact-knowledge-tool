-- FKT Works: durable link between an imported source file and its confirmed budget version.
-- The original binary remains in the existing private obras-documentos bucket.
-- This migration adds metadata only; it does not change or apply anything remotely.

ALTER TABLE public.obras_documento_versoes
  ADD CONSTRAINT obras_documento_versoes_id_workspace_obra_unique
  UNIQUE (id, workspace_id, obra_id);

CREATE TABLE public.obras_orcamento_importacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  obra_id uuid NOT NULL,
  documento_versao_id uuid NOT NULL,
  formato_origem text NOT NULL CHECK (formato_origem IN ('xlsx', 'pdf')),
  estado text NOT NULL DEFAULT 'recebido'
    CHECK (estado IN ('recebido', 'extraido', 'em_validacao', 'confirmado', 'rejeitado', 'erro')),
  orcamento_id uuid,
  orcamento_versao_id uuid,
  dados_extraidos jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(dados_extraidos) = 'object'),
  relatorio_validacao jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(relatorio_validacao) = 'object'),
  imported_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  imported_at timestamptz NOT NULL DEFAULT now(),
  confirmed_at timestamptz,
  CONSTRAINT obras_orcamento_importacoes_documento_fkey
    FOREIGN KEY (documento_versao_id, workspace_id, obra_id)
    REFERENCES public.obras_documento_versoes(id, workspace_id, obra_id) ON DELETE RESTRICT,
  CONSTRAINT obras_orcamento_importacoes_orcamento_fkey
    FOREIGN KEY (orcamento_id, workspace_id, obra_id)
    REFERENCES public.obras_orcamentos(id, workspace_id, obra_id) ON DELETE RESTRICT,
  CONSTRAINT obras_orcamento_importacoes_versao_fkey
    FOREIGN KEY (orcamento_versao_id, orcamento_id, workspace_id, obra_id)
    REFERENCES public.obras_orcamento_versoes(id, orcamento_id, workspace_id, obra_id) ON DELETE RESTRICT,
  CONSTRAINT obras_orcamento_importacoes_confirmacao_check CHECK (
    (orcamento_id IS NULL AND orcamento_versao_id IS NULL AND confirmed_at IS NULL)
    OR
    (orcamento_id IS NOT NULL AND orcamento_versao_id IS NOT NULL AND confirmed_at IS NOT NULL
      AND estado = 'confirmado')
  ),
  CONSTRAINT obras_orcamento_importacoes_context_unique UNIQUE (id, workspace_id, obra_id)
);

CREATE INDEX obras_orcamento_importacoes_obra_created_idx
  ON public.obras_orcamento_importacoes(workspace_id, obra_id, imported_at DESC);
CREATE INDEX obras_orcamento_importacoes_documento_idx
  ON public.obras_orcamento_importacoes(documento_versao_id);

ALTER TABLE public.obras_orcamento_importacoes ENABLE ROW LEVEL SECURITY;

CREATE POLICY obras_orcamento_importacoes_select
  ON public.obras_orcamento_importacoes
  FOR SELECT TO authenticated
  USING (private.obras_can_read(workspace_id));

CREATE POLICY obras_orcamento_importacoes_insert
  ON public.obras_orcamento_importacoes
  FOR INSERT TO authenticated
  WITH CHECK (
    private.obras_can_write(workspace_id)
    AND imported_by = auth.uid()
    AND estado = 'recebido'
    AND orcamento_id IS NULL
    AND orcamento_versao_id IS NULL
    AND confirmed_at IS NULL
  );

REVOKE ALL ON public.obras_orcamento_importacoes FROM anon;
REVOKE UPDATE, DELETE ON public.obras_orcamento_importacoes FROM authenticated;
GRANT SELECT, INSERT ON public.obras_orcamento_importacoes TO authenticated;

COMMENT ON TABLE public.obras_orcamento_importacoes IS
  'Registo de importação de orçamento ligado à versão documental original; a confirmação final e transições de estado são reservadas a RPCs transaccionais.';
COMMENT ON COLUMN public.obras_orcamento_importacoes.dados_extraidos IS
  'Dados estruturados extraídos para pré-visualização; não constituem orçamento confirmado.';
COMMENT ON COLUMN public.obras_orcamento_importacoes.relatorio_validacao IS
  'Avisos, erros por linha e divergências de cálculo apresentados antes da confirmação humana.';

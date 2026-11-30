-- FKT Works budgeting foundation.
-- Scope: EUR only, one workspace per work, global-admin-managed VAT rates.
-- This migration creates the persistent model only. It does not expose write
-- operations for budgets; transactional RPCs and UI follow in subsequent PRs.

CREATE TABLE public.obras_taxas_iva (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pais char(2) NOT NULL,
  regiao text NOT NULL DEFAULT '',
  codigo text NOT NULL,
  designacao text NOT NULL CHECK (length(trim(designacao)) > 0),
  taxa numeric(7,4) NOT NULL CHECK (taxa >= 0 AND taxa <= 100),
  vigente_desde date NOT NULL,
  vigente_ate date,
  activa boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (vigente_ate IS NULL OR vigente_ate >= vigente_desde),
  UNIQUE (pais, regiao, codigo, vigente_desde)
);
CREATE INDEX obras_taxas_iva_vigencia_idx
  ON public.obras_taxas_iva(pais, regiao, vigente_desde, vigente_ate)
  WHERE activa;

CREATE TABLE public.obras_perfis_profissionais (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  obra_id uuid NOT NULL,
  user_id uuid NOT NULL,
  perfil text NOT NULL CHECK (perfil IN ('empreiteiro', 'fiscal')),
  assigned_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT obras_perfis_profissionais_obra_fkey
    FOREIGN KEY (obra_id, workspace_id) REFERENCES public.obras(id, workspace_id) ON DELETE CASCADE,
  CONSTRAINT obras_perfis_profissionais_member_fkey
    FOREIGN KEY (workspace_id, user_id) REFERENCES public.workspace_members(workspace_id, user_id) ON DELETE CASCADE,
  CONSTRAINT obras_perfis_profissionais_unique UNIQUE (obra_id, user_id),
  CONSTRAINT obras_perfis_profissionais_id_context_unique UNIQUE (id, workspace_id, obra_id)
);

-- One explicitly designated approval owner per work. The user must be a member
-- of the same workspace; write-capable workspace role is rechecked by RPCs.
CREATE TABLE public.obras_orcamento_aprovadores (
  obra_id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL,
  user_id uuid NOT NULL,
  assigned_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT obras_orcamento_aprovadores_obra_fkey
    FOREIGN KEY (obra_id, workspace_id) REFERENCES public.obras(id, workspace_id) ON DELETE CASCADE,
  CONSTRAINT obras_orcamento_aprovadores_member_fkey
    FOREIGN KEY (workspace_id, user_id) REFERENCES public.workspace_members(workspace_id, user_id) ON DELETE RESTRICT,
  CONSTRAINT obras_orcamento_aprovadores_context_user_unique UNIQUE (obra_id, workspace_id, user_id)
);
CREATE INDEX obras_orcamento_aprovadores_workspace_user_idx
  ON public.obras_orcamento_aprovadores(workspace_id, user_id);
CREATE INDEX obras_perfis_profissionais_workspace_user_idx
  ON public.obras_perfis_profissionais(workspace_id, user_id);

CREATE TABLE public.obras_orcamentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  obra_id uuid NOT NULL,
  codigo text,
  titulo text NOT NULL CHECK (length(trim(titulo)) > 0),
  tipo text NOT NULL DEFAULT 'inicial'
    CHECK (tipo IN ('inicial','revisao','alternativo','trabalhos_adicionais','trabalhos_a_menos')),
  origem text NOT NULL DEFAULT 'manual' CHECK (origem IN ('manual','importacao')),
  entidade_proponente text,
  current_version_id uuid,
  approved_version_id uuid,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT obras_orcamentos_obra_fkey
    FOREIGN KEY (obra_id, workspace_id) REFERENCES public.obras(id, workspace_id) ON DELETE CASCADE,
  CONSTRAINT obras_orcamentos_id_context_unique UNIQUE (id, workspace_id, obra_id)
);
CREATE INDEX obras_orcamentos_obra_created_idx
  ON public.obras_orcamentos(workspace_id, obra_id, created_at DESC);

CREATE TABLE public.obras_orcamento_versoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  orcamento_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  obra_id uuid NOT NULL,
  numero_versao integer NOT NULL CHECK (numero_versao > 0),
  versao_anterior_id uuid,
  estado text NOT NULL DEFAULT 'rascunho'
    CHECK (estado IN ('rascunho','submetido','pendente_aprovacao','aprovado','rejeitado','substituido')),
  modo_preco text NOT NULL DEFAULT 'sem_iva' CHECK (modo_preco IN ('com_iva','sem_iva')),
  taxa_iva_predefinida_id uuid REFERENCES public.obras_taxas_iva(id) ON DELETE RESTRICT,
  moeda char(3) NOT NULL DEFAULT 'EUR' CHECK (moeda = 'EUR'),
  validade date,
  prazo text,
  condicoes_comerciais text,
  base_tributavel numeric(14,2) NOT NULL DEFAULT 0 CHECK (base_tributavel >= 0),
  total_iva numeric(14,2) NOT NULL DEFAULT 0 CHECK (total_iva >= 0),
  total_com_iva numeric(14,2) NOT NULL DEFAULT 0 CHECK (total_com_iva >= 0),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz,
  CONSTRAINT obras_orcamento_versoes_orcamento_fkey
    FOREIGN KEY (orcamento_id, workspace_id, obra_id)
    REFERENCES public.obras_orcamentos(id, workspace_id, obra_id) ON DELETE CASCADE,
  CONSTRAINT obras_orcamento_versoes_previous_fkey
    FOREIGN KEY (versao_anterior_id, orcamento_id, workspace_id, obra_id)
    REFERENCES public.obras_orcamento_versoes(id, orcamento_id, workspace_id, obra_id) ON DELETE RESTRICT,
  CONSTRAINT obras_orcamento_versoes_number_unique UNIQUE (orcamento_id, numero_versao),
  CONSTRAINT obras_orcamento_versoes_id_context_unique UNIQUE (id, workspace_id, obra_id),
  CONSTRAINT obras_orcamento_versoes_id_budget_context_unique UNIQUE (id, orcamento_id, workspace_id, obra_id)
);
CREATE INDEX obras_orcamento_versoes_status_idx
  ON public.obras_orcamento_versoes(workspace_id, obra_id, estado, created_at DESC);

ALTER TABLE public.obras_orcamentos
  ADD CONSTRAINT obras_orcamentos_current_version_fkey
    FOREIGN KEY (current_version_id, id, workspace_id, obra_id)
    REFERENCES public.obras_orcamento_versoes(id, orcamento_id, workspace_id, obra_id) ON DELETE RESTRICT,
  ADD CONSTRAINT obras_orcamentos_approved_version_fkey
    FOREIGN KEY (approved_version_id, id, workspace_id, obra_id)
    REFERENCES public.obras_orcamento_versoes(id, orcamento_id, workspace_id, obra_id) ON DELETE RESTRICT;

CREATE TABLE public.obras_orcamento_linhas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  orcamento_versao_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  obra_id uuid NOT NULL,
  ordem integer NOT NULL CHECK (ordem >= 0),
  referencia text,
  descricao text NOT NULL CHECK (length(trim(descricao)) > 0),
  rubrica text,
  tipo_linha text NOT NULL DEFAULT 'quantidade' CHECK (tipo_linha IN ('quantidade','verba_global')),
  quantidade numeric(14,4),
  unidade text,
  preco_unitario numeric(14,4),
  valor_global numeric(14,2),
  desconto_tipo text CHECK (desconto_tipo IN ('percentagem','valor')),
  desconto_valor numeric(14,4),
  modo_preco text CHECK (modo_preco IN ('com_iva','sem_iva')),
  taxa_iva_id uuid REFERENCES public.obras_taxas_iva(id) ON DELETE RESTRICT,
  valor_antes_desconto numeric(14,2) NOT NULL DEFAULT 0 CHECK (valor_antes_desconto >= 0),
  valor_desconto numeric(14,2) NOT NULL DEFAULT 0 CHECK (valor_desconto >= 0),
  base_tributavel numeric(14,2) NOT NULL DEFAULT 0 CHECK (base_tributavel >= 0),
  taxa_iva numeric(7,4) NOT NULL DEFAULT 0 CHECK (taxa_iva >= 0 AND taxa_iva <= 100),
  valor_iva numeric(14,2) NOT NULL DEFAULT 0 CHECK (valor_iva >= 0),
  total_com_iva numeric(14,2) NOT NULL DEFAULT 0 CHECK (total_com_iva >= 0),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT obras_orcamento_linhas_versao_fkey
    FOREIGN KEY (orcamento_versao_id, workspace_id, obra_id)
    REFERENCES public.obras_orcamento_versoes(id, workspace_id, obra_id) ON DELETE CASCADE,
  CONSTRAINT obras_orcamento_linhas_shape_check CHECK (
    (
      tipo_linha = 'quantidade'
      AND quantidade IS NOT NULL AND quantidade > 0
      AND unidade IS NOT NULL AND length(trim(unidade)) > 0
      AND preco_unitario IS NOT NULL AND preco_unitario >= 0
      AND valor_global IS NULL
    )
    OR
    (
      tipo_linha = 'verba_global'
      AND quantidade IS NULL
      AND unidade IS NULL
      AND preco_unitario IS NULL
      AND valor_global IS NOT NULL AND valor_global >= 0
    )
  ),
  CONSTRAINT obras_orcamento_linhas_discount_check CHECK (
    (desconto_tipo IS NULL AND desconto_valor IS NULL)
    OR (
      desconto_tipo IS NOT NULL
      AND desconto_valor IS NOT NULL
      AND (
        (desconto_tipo = 'percentagem' AND desconto_valor >= 0 AND desconto_valor <= 100)
        OR (desconto_tipo = 'valor' AND desconto_valor >= 0)
      )
    )
  ),
  CONSTRAINT obras_orcamento_linhas_order_unique UNIQUE (orcamento_versao_id, ordem),
  CONSTRAINT obras_orcamento_linhas_id_context_unique UNIQUE (id, workspace_id, obra_id)
);
CREATE INDEX obras_orcamento_linhas_version_idx
  ON public.obras_orcamento_linhas(orcamento_versao_id, ordem);

CREATE TABLE public.obras_orcamento_custos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  linha_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  obra_id uuid NOT NULL,
  categoria text NOT NULL CHECK (categoria IN ('materiais','mao_de_obra','equipamentos','outros')),
  descricao text NOT NULL CHECK (length(trim(descricao)) > 0),
  quantidade numeric(14,4) CHECK (quantidade IS NULL OR quantidade > 0),
  unidade text,
  custo_unitario numeric(14,4) NOT NULL CHECK (custo_unitario >= 0),
  custo_total numeric(14,2) NOT NULL CHECK (custo_total >= 0),
  ordem integer NOT NULL DEFAULT 0 CHECK (ordem >= 0),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT obras_orcamento_custos_linha_fkey
    FOREIGN KEY (linha_id, workspace_id, obra_id)
    REFERENCES public.obras_orcamento_linhas(id, workspace_id, obra_id) ON DELETE CASCADE
);
CREATE INDEX obras_orcamento_custos_linha_idx
  ON public.obras_orcamento_custos(linha_id, ordem);

CREATE TABLE public.obras_orcamento_aprovacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  orcamento_id uuid NOT NULL,
  versao_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  obra_id uuid NOT NULL,
  estado text NOT NULL CHECK (estado IN ('pendente','aprovado','rejeitado','cancelado')),
  decidido_por uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  entidade_decisora text,
  decidido_em timestamptz,
  observacao text,
  documento_comprovativo_id uuid,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT obras_orcamento_aprovacoes_orcamento_fkey
    FOREIGN KEY (orcamento_id, workspace_id, obra_id)
    REFERENCES public.obras_orcamentos(id, workspace_id, obra_id) ON DELETE CASCADE,
  CONSTRAINT obras_orcamento_aprovacoes_version_fkey
    FOREIGN KEY (orcamento_id, versao_id, workspace_id, obra_id)
    REFERENCES public.obras_orcamento_versoes(orcamento_id, id, workspace_id, obra_id) ON DELETE CASCADE,
  CONSTRAINT obras_orcamento_aprovacoes_designated_approver_fkey
    FOREIGN KEY (obra_id, workspace_id, decidido_por)
    REFERENCES public.obras_orcamento_aprovadores(obra_id, workspace_id, user_id) ON DELETE RESTRICT,
  CONSTRAINT obras_orcamento_aprovacoes_decision_shape_check CHECK (
    (estado IN ('pendente','cancelado') AND decidido_por IS NULL AND decidido_em IS NULL)
    OR (estado IN ('aprovado','rejeitado') AND decidido_por IS NOT NULL AND decidido_em IS NOT NULL)
  ),
  CONSTRAINT obras_orcamento_aprovacoes_document_fkey
    FOREIGN KEY (documento_comprovativo_id, workspace_id, obra_id)
    REFERENCES public.obras_documentos(id, workspace_id, obra_id) ON DELETE RESTRICT
);
CREATE INDEX obras_orcamento_aprovacoes_version_idx
  ON public.obras_orcamento_aprovacoes(versao_id, created_at DESC);

CREATE TABLE public.obras_orcamento_eventos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  orcamento_id uuid NOT NULL,
  versao_id uuid,
  workspace_id uuid NOT NULL,
  obra_id uuid NOT NULL,
  tipo_evento text NOT NULL CHECK (tipo_evento IN (
    'criado','linha_adicionada','linha_alterada','linha_removida',
    'submetido','aprovado','rejeitado','alteracao_material',
    'alteracao_nao_material','importado','nova_versao'
  )),
  actor_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  ocorrido_em timestamptz NOT NULL DEFAULT clock_timestamp(),
  dados_anteriores jsonb,
  dados_novos jsonb,
  resumo text,
  CONSTRAINT obras_orcamento_eventos_orcamento_fkey
    FOREIGN KEY (orcamento_id, workspace_id, obra_id)
    REFERENCES public.obras_orcamentos(id, workspace_id, obra_id) ON DELETE CASCADE,
  CONSTRAINT obras_orcamento_eventos_version_fkey
    FOREIGN KEY (orcamento_id, versao_id, workspace_id, obra_id)
    REFERENCES public.obras_orcamento_versoes(orcamento_id, id, workspace_id, obra_id) ON DELETE RESTRICT
);
CREATE INDEX obras_orcamento_eventos_history_idx
  ON public.obras_orcamento_eventos(orcamento_id, ocorrido_em DESC);

ALTER TABLE public.obras_taxas_iva ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.obras_perfis_profissionais ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.obras_orcamento_aprovadores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.obras_orcamentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.obras_orcamento_versoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.obras_orcamento_linhas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.obras_orcamento_custos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.obras_orcamento_aprovacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.obras_orcamento_eventos ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
  public.obras_taxas_iva, public.obras_perfis_profissionais, public.obras_orcamento_aprovadores, public.obras_orcamentos,
  public.obras_orcamento_versoes, public.obras_orcamento_linhas, public.obras_orcamento_custos,
  public.obras_orcamento_aprovacoes, public.obras_orcamento_eventos
FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE
  public.obras_taxas_iva, public.obras_perfis_profissionais, public.obras_orcamento_aprovadores, public.obras_orcamentos,
  public.obras_orcamento_versoes, public.obras_orcamento_linhas, public.obras_orcamento_custos,
  public.obras_orcamento_aprovacoes, public.obras_orcamento_eventos
TO authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE
  public.obras_taxas_iva, public.obras_perfis_profissionais, public.obras_orcamento_aprovadores
TO authenticated;
GRANT ALL ON TABLE
  public.obras_taxas_iva, public.obras_perfis_profissionais, public.obras_orcamento_aprovadores, public.obras_orcamentos,
  public.obras_orcamento_versoes, public.obras_orcamento_linhas, public.obras_orcamento_custos,
  public.obras_orcamento_aprovacoes, public.obras_orcamento_eventos
TO service_role;

CREATE POLICY obras_taxas_iva_read ON public.obras_taxas_iva
  FOR SELECT TO authenticated USING (true);
CREATE POLICY obras_taxas_iva_global_admin_write ON public.obras_taxas_iva
  FOR ALL TO authenticated USING (public.is_fkt_global_admin())
  WITH CHECK (public.is_fkt_global_admin());

CREATE POLICY obras_orcamento_aprovadores_read ON public.obras_orcamento_aprovadores
  FOR SELECT TO authenticated USING (private.obras_can_read(workspace_id));
CREATE POLICY obras_orcamento_aprovadores_insert ON public.obras_orcamento_aprovadores
  FOR INSERT TO authenticated
  WITH CHECK (private.obras_can_write(workspace_id) AND assigned_by = (SELECT auth.uid()));
CREATE POLICY obras_orcamento_aprovadores_update ON public.obras_orcamento_aprovadores
  FOR UPDATE TO authenticated
  USING (private.obras_can_write(workspace_id))
  WITH CHECK (private.obras_can_write(workspace_id));
CREATE POLICY obras_orcamento_aprovadores_delete ON public.obras_orcamento_aprovadores
  FOR DELETE TO authenticated
  USING (private.obras_can_write(workspace_id));

CREATE POLICY obras_perfis_profissionais_read ON public.obras_perfis_profissionais
  FOR SELECT TO authenticated USING (private.obras_can_read(workspace_id));
CREATE POLICY obras_perfis_profissionais_insert ON public.obras_perfis_profissionais
  FOR INSERT TO authenticated
  WITH CHECK (private.obras_can_write(workspace_id) AND assigned_by = (SELECT auth.uid()));
CREATE POLICY obras_perfis_profissionais_update ON public.obras_perfis_profissionais
  FOR UPDATE TO authenticated
  USING (private.obras_can_write(workspace_id))
  WITH CHECK (private.obras_can_write(workspace_id));
CREATE POLICY obras_perfis_profissionais_delete ON public.obras_perfis_profissionais
  FOR DELETE TO authenticated
  USING (private.obras_can_write(workspace_id));

CREATE POLICY obras_orcamentos_read ON public.obras_orcamentos
  FOR SELECT TO authenticated USING (private.obras_can_read(workspace_id));
CREATE POLICY obras_orcamento_versoes_read ON public.obras_orcamento_versoes
  FOR SELECT TO authenticated USING (private.obras_can_read(workspace_id));
CREATE POLICY obras_orcamento_linhas_read ON public.obras_orcamento_linhas
  FOR SELECT TO authenticated USING (private.obras_can_read(workspace_id));
CREATE POLICY obras_orcamento_custos_read ON public.obras_orcamento_custos
  FOR SELECT TO authenticated USING (
    private.obras_can_read(workspace_id)
    AND private.obras_can_write(workspace_id)
    AND EXISTS (
      SELECT 1 FROM public.obras_perfis_profissionais p
      WHERE p.workspace_id = obras_orcamento_custos.workspace_id
        AND p.obra_id = obras_orcamento_custos.obra_id
        AND p.user_id = (SELECT auth.uid())
        AND p.perfil = 'empreiteiro'
    )
  );
CREATE POLICY obras_orcamento_aprovacoes_read ON public.obras_orcamento_aprovacoes
  FOR SELECT TO authenticated USING (private.obras_can_read(workspace_id));
CREATE POLICY obras_orcamento_eventos_read ON public.obras_orcamento_eventos
  FOR SELECT TO authenticated USING (private.obras_can_read(workspace_id));

-- Writes to budgets, versions, lines, costs, approvals and events are deliberately
-- withheld until server-side transactional RPCs enforce calculation, approval,
-- immutability and audit rules. The global admin alone maintains VAT definitions.

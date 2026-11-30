-- FKT Works issue #139: physical measurements, reported execution and
-- contractual variations are separate records. This is schema/RLS only;
-- state transitions and calculations will be exposed through transactional RPCs.

ALTER TABLE public.obras_documento_versoes
  ADD CONSTRAINT obras_documento_versoes_id_workspace_obra_unique
  UNIQUE (id, workspace_id, obra_id);

CREATE TABLE public.obras_medicoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  obra_id uuid NOT NULL,
  orcamento_id uuid NOT NULL,
  versao_contratual_id uuid NOT NULL,
  periodo_inicio date NOT NULL,
  periodo_fim date NOT NULL,
  data_medicao date NOT NULL,
  estado text NOT NULL DEFAULT 'rascunho'
    CHECK (estado IN ('rascunho','submetida','aprovada','rejeitada','cancelada')),
  observacao text,
  submetida_por uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  submetida_em timestamptz,
  decidida_por uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  decidida_em timestamptz,
  observacao_decisao text,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT obras_medicoes_periodo_check CHECK (periodo_fim >= periodo_inicio),
  CONSTRAINT obras_medicoes_data_check CHECK (data_medicao BETWEEN periodo_inicio AND periodo_fim),
  CONSTRAINT obras_medicoes_submission_shape_check CHECK (
    (estado = 'rascunho' AND submetida_por IS NULL AND submetida_em IS NULL)
    OR (estado IN ('submetida','aprovada','rejeitada','cancelada') AND submetida_por IS NOT NULL AND submetida_em IS NOT NULL)
  ),
  CONSTRAINT obras_medicoes_decision_shape_check CHECK (
    (estado IN ('rascunho','submetida','cancelada') AND decidida_por IS NULL AND decidida_em IS NULL)
    OR (estado IN ('aprovada','rejeitada') AND decidida_por IS NOT NULL AND decidida_em IS NOT NULL)
  ),
  CONSTRAINT obras_medicoes_id_context_unique UNIQUE (id, workspace_id, obra_id),
  CONSTRAINT obras_medicoes_contract_version_fkey
    FOREIGN KEY (versao_contratual_id, orcamento_id, workspace_id, obra_id)
    REFERENCES public.obras_orcamento_versoes(id, orcamento_id, workspace_id, obra_id)
    ON DELETE RESTRICT,
  CONSTRAINT obras_medicoes_period_unique
    UNIQUE (workspace_id, obra_id, versao_contratual_id, periodo_inicio, periodo_fim)
);
CREATE INDEX obras_medicoes_work_period_idx
  ON public.obras_medicoes(workspace_id, obra_id, periodo_inicio DESC, periodo_fim DESC);
CREATE INDEX obras_medicoes_status_idx
  ON public.obras_medicoes(workspace_id, obra_id, estado, created_at DESC);

CREATE TABLE public.obras_medicoes_linhas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  medicao_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  obra_id uuid NOT NULL,
  linha_orcamento_id uuid NOT NULL,
  quantidade_periodo numeric(14,4) NOT NULL CHECK (quantidade_periodo > 0),
  unidade_snapshot text NOT NULL CHECK (length(btrim(unidade_snapshot)) > 0),
  descricao_snapshot text NOT NULL CHECK (length(btrim(descricao_snapshot)) > 0),
  observacao text,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT obras_medicoes_linhas_unique UNIQUE (medicao_id, linha_orcamento_id),
  CONSTRAINT obras_medicoes_linhas_medicao_fkey
    FOREIGN KEY (medicao_id, workspace_id, obra_id)
    REFERENCES public.obras_medicoes(id, workspace_id, obra_id) ON DELETE CASCADE,
  CONSTRAINT obras_medicoes_linhas_budget_line_fkey
    FOREIGN KEY (linha_orcamento_id, workspace_id, obra_id)
    REFERENCES public.obras_orcamento_linhas(id, workspace_id, obra_id) ON DELETE RESTRICT
);
CREATE INDEX obras_medicoes_linhas_budget_line_idx
  ON public.obras_medicoes_linhas(workspace_id, obra_id, linha_orcamento_id);

CREATE TABLE public.obras_medicao_referencias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  medicao_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  obra_id uuid NOT NULL,
  visita_id uuid,
  ocorrencia_id uuid,
  acao_id uuid,
  documento_versao_id uuid,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT obras_medicao_referencias_one_target_check
    CHECK (num_nonnulls(visita_id, ocorrencia_id, acao_id, documento_versao_id) = 1),
  CONSTRAINT obras_medicao_referencias_medicao_fkey
    FOREIGN KEY (medicao_id, workspace_id, obra_id)
    REFERENCES public.obras_medicoes(id, workspace_id, obra_id) ON DELETE CASCADE,
  CONSTRAINT obras_medicao_referencias_visita_fkey
    FOREIGN KEY (visita_id, workspace_id, obra_id)
    REFERENCES public.obras_visitas(id, workspace_id, obra_id) ON DELETE RESTRICT,
  CONSTRAINT obras_medicao_referencias_ocorrencia_fkey
    FOREIGN KEY (ocorrencia_id, workspace_id, obra_id)
    REFERENCES public.obras_ocorrencias(id, workspace_id, obra_id) ON DELETE RESTRICT,
  CONSTRAINT obras_medicao_referencias_acao_fkey
    FOREIGN KEY (acao_id, workspace_id, obra_id)
    REFERENCES public.obras_acoes(id, workspace_id, obra_id) ON DELETE RESTRICT,
  CONSTRAINT obras_medicao_referencias_document_fkey
    FOREIGN KEY (documento_versao_id, workspace_id, obra_id)
    REFERENCES public.obras_documento_versoes(id, workspace_id, obra_id) ON DELETE RESTRICT
);
CREATE INDEX obras_medicao_referencias_medicao_idx
  ON public.obras_medicao_referencias(medicao_id, created_at);

-- Execution is deliberately not a measurement: it records a report that work
-- was carried out, with a separate confirmation state and separate quantities.
CREATE TABLE public.obras_execucoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  obra_id uuid NOT NULL,
  orcamento_id uuid NOT NULL,
  versao_contratual_id uuid NOT NULL,
  periodo_inicio date NOT NULL,
  periodo_fim date NOT NULL,
  data_execucao date NOT NULL,
  estado text NOT NULL DEFAULT 'rascunho'
    CHECK (estado IN ('rascunho','submetida','confirmada','rejeitada','cancelada')),
  observacao text,
  reportada_por uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  reportada_em timestamptz,
  confirmada_por uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  confirmada_em timestamptz,
  observacao_confirmacao text,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT obras_execucoes_periodo_check CHECK (periodo_fim >= periodo_inicio),
  CONSTRAINT obras_execucoes_data_check CHECK (data_execucao BETWEEN periodo_inicio AND periodo_fim),
  CONSTRAINT obras_execucoes_report_shape_check CHECK (
    (estado = 'rascunho' AND reportada_por IS NULL AND reportada_em IS NULL)
    OR (estado IN ('submetida','confirmada','rejeitada','cancelada') AND reportada_por IS NOT NULL AND reportada_em IS NOT NULL)
  ),
  CONSTRAINT obras_execucoes_confirmation_shape_check CHECK (
    (estado IN ('rascunho','submetida','cancelada') AND confirmada_por IS NULL AND confirmada_em IS NULL)
    OR (estado IN ('confirmada','rejeitada') AND confirmada_por IS NOT NULL AND confirmada_em IS NOT NULL)
  ),
  CONSTRAINT obras_execucoes_id_context_unique UNIQUE (id, workspace_id, obra_id),
  CONSTRAINT obras_execucoes_contract_version_fkey
    FOREIGN KEY (versao_contratual_id, orcamento_id, workspace_id, obra_id)
    REFERENCES public.obras_orcamento_versoes(id, orcamento_id, workspace_id, obra_id)
    ON DELETE RESTRICT,
  CONSTRAINT obras_execucoes_period_unique
    UNIQUE (workspace_id, obra_id, versao_contratual_id, periodo_inicio, periodo_fim)
);
CREATE INDEX obras_execucoes_work_period_idx
  ON public.obras_execucoes(workspace_id, obra_id, periodo_inicio DESC, periodo_fim DESC);
CREATE INDEX obras_execucoes_status_idx
  ON public.obras_execucoes(workspace_id, obra_id, estado, created_at DESC);

CREATE TRIGGER obras_medicoes_updated_at BEFORE UPDATE ON public.obras_medicoes FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER obras_execucoes_updated_at BEFORE UPDATE ON public.obras_execucoes FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.obras_execucoes_linhas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  execucao_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  obra_id uuid NOT NULL,
  linha_orcamento_id uuid NOT NULL,
  quantidade_reportada numeric(14,4) NOT NULL CHECK (quantidade_reportada > 0),
  unidade_snapshot text NOT NULL CHECK (length(btrim(unidade_snapshot)) > 0),
  descricao_snapshot text NOT NULL CHECK (length(btrim(descricao_snapshot)) > 0),
  observacao text,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT obras_execucoes_linhas_unique UNIQUE (execucao_id, linha_orcamento_id),
  CONSTRAINT obras_execucoes_linhas_header_fkey
    FOREIGN KEY (execucao_id, workspace_id, obra_id)
    REFERENCES public.obras_execucoes(id, workspace_id, obra_id) ON DELETE CASCADE,
  CONSTRAINT obras_execucoes_linhas_budget_line_fkey
    FOREIGN KEY (linha_orcamento_id, workspace_id, obra_id)
    REFERENCES public.obras_orcamento_linhas(id, workspace_id, obra_id) ON DELETE RESTRICT
);
CREATE INDEX obras_execucoes_linhas_budget_line_idx
  ON public.obras_execucoes_linhas(workspace_id, obra_id, linha_orcamento_id);

-- Additional/less work uses the existing budget approval lifecycle. This table
-- links that budget/version to the approved contract version it changes; its
-- approval state is always derived from the linked budget version, never copied.
CREATE TABLE public.obras_orcamento_variacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  obra_id uuid NOT NULL,
  tipo_variacao text NOT NULL CHECK (tipo_variacao IN ('trabalhos_adicionais','trabalhos_a_menos')),
  versao_contratual_base_id uuid NOT NULL,
  orcamento_id uuid NOT NULL,
  versao_orcamento_id uuid NOT NULL,
  justificacao text NOT NULL CHECK (length(btrim(justificacao)) BETWEEN 1 AND 4000),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT obras_orcamento_variacoes_unique UNIQUE (versao_orcamento_id),
  CONSTRAINT obras_orcamento_variacoes_id_context_unique UNIQUE (id, workspace_id, obra_id),
  CONSTRAINT obras_orcamento_variacoes_base_version_fkey
    FOREIGN KEY (versao_contratual_base_id, workspace_id, obra_id)
    REFERENCES public.obras_orcamento_versoes(id, workspace_id, obra_id) ON DELETE RESTRICT,
  CONSTRAINT obras_orcamento_variacoes_budget_fkey
    FOREIGN KEY (orcamento_id, workspace_id, obra_id)
    REFERENCES public.obras_orcamentos(id, workspace_id, obra_id) ON DELETE RESTRICT,
  CONSTRAINT obras_orcamento_variacoes_budget_version_fkey
    FOREIGN KEY (versao_orcamento_id, orcamento_id, workspace_id, obra_id)
    REFERENCES public.obras_orcamento_versoes(id, orcamento_id, workspace_id, obra_id) ON DELETE RESTRICT
);
CREATE INDEX obras_orcamento_variacoes_contract_idx
  ON public.obras_orcamento_variacoes(workspace_id, obra_id, versao_contratual_base_id);

CREATE TABLE public.obras_orcamento_variacao_documentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  variacao_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  obra_id uuid NOT NULL,
  documento_versao_id uuid NOT NULL,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT obras_orcamento_variacao_documentos_unique UNIQUE (variacao_id, documento_versao_id),
  CONSTRAINT obras_orcamento_variacao_documentos_variacao_fkey
    FOREIGN KEY (variacao_id, workspace_id, obra_id)
    REFERENCES public.obras_orcamento_variacoes(id, workspace_id, obra_id) ON DELETE CASCADE,
  CONSTRAINT obras_orcamento_variacao_documentos_document_fkey
    FOREIGN KEY (documento_versao_id, workspace_id, obra_id)
    REFERENCES public.obras_documento_versoes(id, workspace_id, obra_id) ON DELETE RESTRICT
);

CREATE TABLE public.obras_medicao_eventos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  medicao_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  obra_id uuid NOT NULL,
  tipo_evento text NOT NULL CHECK (tipo_evento IN ('criada','submetida','aprovada','rejeitada','cancelada','linha_adicionada','linha_alterada','linha_removida')),
  actor_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  ocorrido_em timestamptz NOT NULL DEFAULT clock_timestamp(),
  dados_anteriores jsonb,
  dados_novos jsonb,
  resumo text,
  CONSTRAINT obras_medicao_eventos_medicao_fkey
    FOREIGN KEY (medicao_id, workspace_id, obra_id)
    REFERENCES public.obras_medicoes(id, workspace_id, obra_id) ON DELETE RESTRICT
);
CREATE INDEX obras_medicao_eventos_history_idx
  ON public.obras_medicao_eventos(medicao_id, ocorrido_em DESC);

CREATE TABLE public.obras_execucao_eventos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  execucao_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  obra_id uuid NOT NULL,
  tipo_evento text NOT NULL CHECK (tipo_evento IN ('criada','submetida','confirmada','rejeitada','cancelada','linha_adicionada','linha_alterada','linha_removida')),
  actor_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  ocorrido_em timestamptz NOT NULL DEFAULT clock_timestamp(),
  dados_anteriores jsonb,
  dados_novos jsonb,
  resumo text,
  CONSTRAINT obras_execucao_eventos_execucao_fkey
    FOREIGN KEY (execucao_id, workspace_id, obra_id)
    REFERENCES public.obras_execucoes(id, workspace_id, obra_id) ON DELETE RESTRICT
);
CREATE INDEX obras_execucao_eventos_history_idx
  ON public.obras_execucao_eventos(execucao_id, ocorrido_em DESC);

-- Guard that each recorded line belongs to the immutable approved contract
-- version referenced by its measurement/execution header.
CREATE OR REPLACE FUNCTION private.validar_obras_medicao_linha()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_version uuid;
  v_line_version uuid;
  v_line_type text;
  v_quantity_unit text;
  v_description text;
BEGIN
  SELECT m.versao_contratual_id INTO v_version
  FROM public.obras_medicoes m
  WHERE m.id = NEW.medicao_id
    AND m.workspace_id = NEW.workspace_id
    AND m.obra_id = NEW.obra_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Medição não encontrada nesta obra' USING ERRCODE = '23503';
  END IF;

  SELECT l.orcamento_versao_id, l.tipo_linha, l.unidade, l.descricao
  INTO v_line_version, v_line_type, v_quantity_unit, v_description
  FROM public.obras_orcamento_linhas l
  WHERE l.id = NEW.linha_orcamento_id
    AND l.workspace_id = NEW.workspace_id
    AND l.obra_id = NEW.obra_id;
  IF NOT FOUND OR v_line_version <> v_version THEN
    RAISE EXCEPTION 'A linha tem de pertencer à versão contratual de base da medição' USING ERRCODE = '23514';
  END IF;
  IF v_line_type <> 'quantidade' THEN
    RAISE EXCEPTION 'Só linhas com quantidade e unidade podem receber medições físicas' USING ERRCODE = '23514';
  END IF;
  NEW.unidade_snapshot := v_quantity_unit;
  NEW.descricao_snapshot := v_description;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.validar_obras_medicao_linha() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER obras_medicoes_linhas_validar
BEFORE INSERT OR UPDATE ON public.obras_medicoes_linhas
FOR EACH ROW EXECUTE FUNCTION private.validar_obras_medicao_linha();

CREATE OR REPLACE FUNCTION private.validar_obras_execucao_linha()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_version uuid;
  v_line_version uuid;
  v_line_type text;
  v_quantity_unit text;
  v_description text;
BEGIN
  SELECT e.versao_contratual_id INTO v_version
  FROM public.obras_execucoes e
  WHERE e.id = NEW.execucao_id
    AND e.workspace_id = NEW.workspace_id
    AND e.obra_id = NEW.obra_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Registo de execução não encontrado nesta obra' USING ERRCODE = '23503';
  END IF;

  SELECT l.orcamento_versao_id, l.tipo_linha, l.unidade, l.descricao
  INTO v_line_version, v_line_type, v_quantity_unit, v_description
  FROM public.obras_orcamento_linhas l
  WHERE l.id = NEW.linha_orcamento_id
    AND l.workspace_id = NEW.workspace_id
    AND l.obra_id = NEW.obra_id;
  IF NOT FOUND OR v_line_version <> v_version THEN
    RAISE EXCEPTION 'A linha tem de pertencer à versão contratual de base da execução' USING ERRCODE = '23514';
  END IF;
  IF v_line_type <> 'quantidade' THEN
    RAISE EXCEPTION 'Só linhas com quantidade e unidade podem receber quantidades de execução reportada' USING ERRCODE = '23514';
  END IF;
  NEW.unidade_snapshot := v_quantity_unit;
  NEW.descricao_snapshot := v_description;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.validar_obras_execucao_linha() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER obras_execucoes_linhas_validar
BEFORE INSERT OR UPDATE ON public.obras_execucoes_linhas
FOR EACH ROW EXECUTE FUNCTION private.validar_obras_execucao_linha();

CREATE OR REPLACE FUNCTION private.validar_obras_medicao_versao_contratual()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.obras_orcamento_versoes v
    WHERE v.id = NEW.versao_contratual_id
      AND v.orcamento_id = NEW.orcamento_id
      AND v.workspace_id = NEW.workspace_id
      AND v.obra_id = NEW.obra_id
      AND v.estado = 'aprovado'
  ) THEN
    RAISE EXCEPTION 'A medição tem de usar uma versão contratual anteriormente aprovada' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.validar_obras_medicao_versao_contratual() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER obras_medicoes_validar_versao
BEFORE INSERT OR UPDATE OF versao_contratual_id, orcamento_id, workspace_id, obra_id ON public.obras_medicoes
FOR EACH ROW EXECUTE FUNCTION private.validar_obras_medicao_versao_contratual();

CREATE OR REPLACE FUNCTION private.validar_obras_execucao_versao_contratual()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.obras_orcamento_versoes v
    WHERE v.id = NEW.versao_contratual_id
      AND v.orcamento_id = NEW.orcamento_id
      AND v.workspace_id = NEW.workspace_id
      AND v.obra_id = NEW.obra_id
      AND v.estado = 'aprovado'
  ) THEN
    RAISE EXCEPTION 'A execução tem de usar uma versão contratual anteriormente aprovada' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.validar_obras_execucao_versao_contratual() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER obras_execucoes_validar_versao
BEFORE INSERT OR UPDATE OF versao_contratual_id, orcamento_id, workspace_id, obra_id ON public.obras_execucoes
FOR EACH ROW EXECUTE FUNCTION private.validar_obras_execucao_versao_contratual();

CREATE OR REPLACE FUNCTION private.validar_obras_orcamento_variacao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_budget_type text;
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.obras_orcamento_versoes v
    JOIN public.obras_orcamentos b
      ON b.id = v.orcamento_id
     AND b.workspace_id = v.workspace_id
     AND b.obra_id = v.obra_id
    WHERE v.id = NEW.versao_contratual_base_id
      AND v.workspace_id = NEW.workspace_id
      AND v.obra_id = NEW.obra_id
      AND v.estado = 'aprovado'
      AND b.tipo IN ('inicial','revisao')
  ) THEN
    RAISE EXCEPTION 'A variação tem de identificar uma versão contratual anteriormente aprovada' USING ERRCODE = '23514';
  END IF;

  SELECT b.tipo INTO v_budget_type
  FROM public.obras_orcamentos b
  JOIN public.obras_orcamento_versoes v
    ON v.orcamento_id = b.id
   AND v.workspace_id = b.workspace_id
   AND v.obra_id = b.obra_id
  WHERE b.id = NEW.orcamento_id
    AND b.workspace_id = NEW.workspace_id
    AND b.obra_id = NEW.obra_id
    AND v.id = NEW.versao_orcamento_id;

  IF NOT FOUND OR v_budget_type <> NEW.tipo_variacao THEN
    RAISE EXCEPTION 'O orçamento associado tem de ser do tipo de trabalhos adicionais ou trabalhos a menos indicado' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.validar_obras_orcamento_variacao() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER obras_orcamento_variacoes_validar
BEFORE INSERT OR UPDATE ON public.obras_orcamento_variacoes
FOR EACH ROW EXECUTE FUNCTION private.validar_obras_orcamento_variacao();

CREATE OR REPLACE FUNCTION private.validar_obras_medicao_referencia()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.documento_versao_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.obras_documento_versoes d
    WHERE d.id = NEW.documento_versao_id
      AND d.workspace_id = NEW.workspace_id
      AND d.obra_id = NEW.obra_id
  ) THEN
    RAISE EXCEPTION 'O documento de evidência tem de pertencer à mesma obra' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.validar_obras_medicao_referencia() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER obras_medicao_referencias_validar
BEFORE INSERT OR UPDATE ON public.obras_medicao_referencias
FOR EACH ROW EXECUTE FUNCTION private.validar_obras_medicao_referencia();

CREATE OR REPLACE FUNCTION private.validar_obras_variacao_documento()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.obras_documento_versoes d
    WHERE d.id = NEW.documento_versao_id
      AND d.workspace_id = NEW.workspace_id
      AND d.obra_id = NEW.obra_id
  ) THEN
    RAISE EXCEPTION 'O documento de evidência tem de pertencer à mesma obra' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.validar_obras_variacao_documento() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER obras_orcamento_variacao_documentos_validar
BEFORE INSERT OR UPDATE ON public.obras_orcamento_variacao_documentos
FOR EACH ROW EXECUTE FUNCTION private.validar_obras_variacao_documento();

-- Every table is read-only to clients until transactional RPCs are added.
ALTER TABLE public.obras_medicoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.obras_medicoes_linhas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.obras_medicao_referencias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.obras_execucoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.obras_execucoes_linhas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.obras_orcamento_variacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.obras_orcamento_variacao_documentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.obras_medicao_eventos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.obras_execucao_eventos ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
  public.obras_medicoes, public.obras_medicoes_linhas, public.obras_medicao_referencias,
  public.obras_execucoes, public.obras_execucoes_linhas,
  public.obras_orcamento_variacoes, public.obras_orcamento_variacao_documentos,
  public.obras_medicao_eventos, public.obras_execucao_eventos
FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE
  public.obras_medicoes, public.obras_medicoes_linhas, public.obras_medicao_referencias,
  public.obras_execucoes, public.obras_execucoes_linhas,
  public.obras_orcamento_variacoes, public.obras_orcamento_variacao_documentos,
  public.obras_medicao_eventos, public.obras_execucao_eventos
TO authenticated;
GRANT ALL ON TABLE
  public.obras_medicoes, public.obras_medicoes_linhas, public.obras_medicao_referencias,
  public.obras_execucoes, public.obras_execucoes_linhas,
  public.obras_orcamento_variacoes, public.obras_orcamento_variacao_documentos,
  public.obras_medicao_eventos, public.obras_execucao_eventos
TO service_role;

CREATE POLICY obras_medicoes_read ON public.obras_medicoes FOR SELECT TO authenticated USING (private.obras_can_read(workspace_id));
CREATE POLICY obras_medicoes_linhas_read ON public.obras_medicoes_linhas FOR SELECT TO authenticated USING (private.obras_can_read(workspace_id));
CREATE POLICY obras_medicao_referencias_read ON public.obras_medicao_referencias FOR SELECT TO authenticated USING (private.obras_can_read(workspace_id));
CREATE POLICY obras_execucoes_read ON public.obras_execucoes FOR SELECT TO authenticated USING (private.obras_can_read(workspace_id));
CREATE POLICY obras_execucoes_linhas_read ON public.obras_execucoes_linhas FOR SELECT TO authenticated USING (private.obras_can_read(workspace_id));
CREATE POLICY obras_orcamento_variacoes_read ON public.obras_orcamento_variacoes FOR SELECT TO authenticated USING (private.obras_can_read(workspace_id));
CREATE POLICY obras_orcamento_variacao_documentos_read ON public.obras_orcamento_variacao_documentos FOR SELECT TO authenticated USING (private.obras_can_read(workspace_id));
CREATE POLICY obras_medicao_eventos_read ON public.obras_medicao_eventos FOR SELECT TO authenticated USING (private.obras_can_read(workspace_id));
CREATE POLICY obras_execucao_eventos_read ON public.obras_execucao_eventos FOR SELECT TO authenticated USING (private.obras_can_read(workspace_id));

COMMENT ON TABLE public.obras_medicoes IS 'Medições físicas por período e versão contratual aprovada; não representam facturação nem pagamento.';
COMMENT ON TABLE public.obras_execucoes IS 'Registos separados de execução reportada e confirmada; não são equivalentes a medição física ou facturação.';
COMMENT ON TABLE public.obras_orcamento_variacoes IS 'Liga orçamentos de trabalhos adicionais/a menos à versão contratual aprovada que alteram; o estado deriva da aprovação do orçamento.';

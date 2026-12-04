-- FKT Works #139: immutable reconciliation facts and append-only workflow.
-- This migration is repository-only until explicitly applied to the single production Supabase project.

ALTER TABLE public.obras_medicoes_linhas
  ADD CONSTRAINT obras_medicoes_linhas_id_context_unique UNIQUE (id, workspace_id, obra_id);
ALTER TABLE public.obras_execucoes_linhas
  ADD CONSTRAINT obras_execucoes_linhas_id_context_unique UNIQUE (id, workspace_id, obra_id);

CREATE TABLE public.obras_medicao_execucao_reconciliacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  obra_id uuid NOT NULL,
  medicao_linha_id uuid NOT NULL,
  execucao_linha_id uuid NOT NULL,
  tipo_registo text NOT NULL CHECK (tipo_registo IN ('sobreposicao','sem_sobreposicao','ajuste')),
  reconciliacao_origem_id uuid,
  quantidade_delta numeric(14,4) NOT NULL,
  unidade_snapshot text NOT NULL CHECK (length(btrim(unidade_snapshot)) > 0),
  justificacao text NOT NULL CHECK (length(btrim(justificacao)) BETWEEN 1 AND 4000),
  documento_versao_id uuid NOT NULL,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT obras_medicao_execucao_reconciliacoes_shape CHECK (
    (tipo_registo = 'sobreposicao' AND reconciliacao_origem_id IS NULL AND quantidade_delta > 0)
    OR (tipo_registo = 'sem_sobreposicao' AND reconciliacao_origem_id IS NULL AND quantidade_delta = 0)
    OR (tipo_registo = 'ajuste' AND reconciliacao_origem_id IS NOT NULL AND quantidade_delta <> 0)
  ),
  CONSTRAINT obras_medicao_execucao_reconciliacoes_medicao_fkey
    FOREIGN KEY (medicao_linha_id, workspace_id, obra_id)
    REFERENCES public.obras_medicoes_linhas(id, workspace_id, obra_id) ON DELETE RESTRICT,
  CONSTRAINT obras_medicao_execucao_reconciliacoes_execucao_fkey
    FOREIGN KEY (execucao_linha_id, workspace_id, obra_id)
    REFERENCES public.obras_execucoes_linhas(id, workspace_id, obra_id) ON DELETE RESTRICT,
  CONSTRAINT obras_medicao_execucao_reconciliacoes_origem_fkey
    FOREIGN KEY (reconciliacao_origem_id, workspace_id, obra_id)
    REFERENCES public.obras_medicao_execucao_reconciliacoes(id, workspace_id, obra_id) ON DELETE RESTRICT,
  CONSTRAINT obras_medicao_execucao_reconciliacoes_documento_fkey
    FOREIGN KEY (documento_versao_id, workspace_id, obra_id)
    REFERENCES public.obras_documento_versoes(id, workspace_id, obra_id) ON DELETE RESTRICT,
  CONSTRAINT obras_medicao_execucao_reconciliacoes_id_context_unique UNIQUE (id, workspace_id, obra_id)
);
CREATE UNIQUE INDEX obras_medicao_execucao_reconciliacoes_pair_unique
  ON public.obras_medicao_execucao_reconciliacoes(medicao_linha_id, execucao_linha_id)
  WHERE tipo_registo IN ('sobreposicao','sem_sobreposicao');
CREATE INDEX obras_medicao_execucao_reconciliacoes_medicao_idx
  ON public.obras_medicao_execucao_reconciliacoes(workspace_id, obra_id, medicao_linha_id);
CREATE INDEX obras_medicao_execucao_reconciliacoes_execucao_idx
  ON public.obras_medicao_execucao_reconciliacoes(workspace_id, obra_id, execucao_linha_id);
CREATE INDEX obras_medicao_execucao_reconciliacoes_origem_idx
  ON public.obras_medicao_execucao_reconciliacoes(reconciliacao_origem_id)
  WHERE reconciliacao_origem_id IS NOT NULL;

CREATE TABLE public.obras_medicao_execucao_reconciliacao_eventos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  evento_numero bigint GENERATED ALWAYS AS IDENTITY,
  reconciliacao_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  obra_id uuid NOT NULL,
  tipo_evento text NOT NULL CHECK (tipo_evento IN ('criada','submetida','aprovada','rejeitada')),
  actor_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  ocorrido_em timestamptz NOT NULL DEFAULT clock_timestamp(),
  observacao text,
  CONSTRAINT obras_medicao_execucao_reconciliacao_eventos_numero_unique UNIQUE (reconciliacao_id, evento_numero),
  CONSTRAINT obras_medicao_execucao_reconciliacao_eventos_reconciliacao_fkey
    FOREIGN KEY (reconciliacao_id, workspace_id, obra_id)
    REFERENCES public.obras_medicao_execucao_reconciliacoes(id, workspace_id, obra_id) ON DELETE RESTRICT
);
CREATE INDEX obras_medicao_execucao_reconciliacao_eventos_history_idx
  ON public.obras_medicao_execucao_reconciliacao_eventos(reconciliacao_id, evento_numero);

ALTER TABLE public.obras_medicao_execucao_reconciliacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.obras_medicao_execucao_reconciliacao_eventos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE
  public.obras_medicao_execucao_reconciliacoes,
  public.obras_medicao_execucao_reconciliacao_eventos
FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE
  public.obras_medicao_execucao_reconciliacoes,
  public.obras_medicao_execucao_reconciliacao_eventos
TO authenticated;
GRANT ALL ON TABLE
  public.obras_medicao_execucao_reconciliacoes,
  public.obras_medicao_execucao_reconciliacao_eventos
TO service_role;
CREATE POLICY obras_medicao_execucao_reconciliacoes_read
  ON public.obras_medicao_execucao_reconciliacoes FOR SELECT TO authenticated
  USING (private.obras_can_read(workspace_id));
CREATE POLICY obras_medicao_execucao_reconciliacao_eventos_read
  ON public.obras_medicao_execucao_reconciliacao_eventos FOR SELECT TO authenticated
  USING (private.obras_can_read(workspace_id));

CREATE OR REPLACE FUNCTION private.impedir_alteracao_obras_medicao_execucao_reconciliacoes()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  RAISE EXCEPTION 'Os registos de reconciliação são imutáveis; registe um ajuste' USING ERRCODE = '55000';
END;
$function$;
REVOKE ALL ON FUNCTION private.impedir_alteracao_obras_medicao_execucao_reconciliacoes() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER obras_medicao_execucao_reconciliacoes_immutable
  BEFORE UPDATE OR DELETE ON public.obras_medicao_execucao_reconciliacoes
  FOR EACH ROW EXECUTE FUNCTION private.impedir_alteracao_obras_medicao_execucao_reconciliacoes();

CREATE OR REPLACE FUNCTION private.impedir_alteracao_obras_medicao_execucao_reconciliacao_eventos()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  RAISE EXCEPTION 'O histórico de reconciliação é append-only' USING ERRCODE = '55000';
END;
$function$;
REVOKE ALL ON FUNCTION private.impedir_alteracao_obras_medicao_execucao_reconciliacao_eventos() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER obras_medicao_execucao_reconciliacao_eventos_immutable
  BEFORE UPDATE OR DELETE ON public.obras_medicao_execucao_reconciliacao_eventos
  FOR EACH ROW EXECUTE FUNCTION private.impedir_alteracao_obras_medicao_execucao_reconciliacao_eventos();

CREATE OR REPLACE FUNCTION private.works_reconciliation_state(p_reconciliacao_id uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
  SELECT CASE e.tipo_evento
    WHEN 'criada' THEN 'rascunho'
    WHEN 'submetida' THEN 'submetida'
    WHEN 'aprovada' THEN 'aprovada'
    WHEN 'rejeitada' THEN 'rejeitada'
  END
  FROM public.obras_medicao_execucao_reconciliacao_eventos e
  WHERE e.reconciliacao_id = p_reconciliacao_id
  ORDER BY e.evento_numero DESC
  LIMIT 1;
$function$;
REVOKE ALL ON FUNCTION private.works_reconciliation_state(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.works_contract_lines_same_physical_work(
  p_line_a uuid, p_version_a uuid, p_line_b uuid, p_version_b uuid
)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
  WITH RECURSIVE from_a(line_id, version_id) AS (
    SELECT p_line_a, p_version_a
    UNION
    SELECT l.linha_destino_id, l.versao_destino_id
    FROM from_a a
    JOIN public.obras_orcamento_linhas_linhagem l
      ON l.linha_origem_id = a.line_id
     AND l.versao_origem_id = a.version_id
    WHERE l.linha_destino_id IS NOT NULL
      AND l.tipo_relacao IN ('mantida','reduzida','redefinida')
  ),
  from_b(line_id, version_id) AS (
    SELECT p_line_b, p_version_b
    UNION
    SELECT l.linha_destino_id, l.versao_destino_id
    FROM from_b b
    JOIN public.obras_orcamento_linhas_linhagem l
      ON l.linha_origem_id = b.line_id
     AND l.versao_origem_id = b.version_id
    WHERE l.linha_destino_id IS NOT NULL
      AND l.tipo_relacao IN ('mantida','reduzida','redefinida')
  )
  SELECT EXISTS (
    SELECT 1 FROM from_a WHERE line_id = p_line_b AND version_id = p_version_b
  ) OR EXISTS (
    SELECT 1 FROM from_b WHERE line_id = p_line_a AND version_id = p_version_a
  );
$function$;
REVOKE ALL ON FUNCTION private.works_contract_lines_same_physical_work(uuid,uuid,uuid,uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.works_validate_reconciliation_pair(
  p_workspace_id uuid, p_obra_id uuid, p_medicao_linha_id uuid, p_execucao_linha_id uuid
)
RETURNS TABLE (
  quantidade_medida numeric,
  quantidade_executada numeric,
  unidade text
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_measurement_version uuid;
  v_execution_version uuid;
  v_measurement_state text;
  v_execution_state text;
  v_measurement_budget_line uuid;
  v_execution_budget_line uuid;
  v_measurement_unit text;
  v_execution_unit text;
BEGIN
  SELECT ml.quantidade_periodo, ml.unidade_snapshot, m.versao_contratual_id,
         m.estado, ml.linha_orcamento_id
  INTO quantidade_medida, v_measurement_unit, v_measurement_version,
       v_measurement_state, v_measurement_budget_line
  FROM public.obras_medicoes_linhas ml
  JOIN public.obras_medicoes m
    ON m.id = ml.medicao_id AND m.workspace_id = ml.workspace_id AND m.obra_id = ml.obra_id
  WHERE ml.id = p_medicao_linha_id
    AND ml.workspace_id = p_workspace_id AND ml.obra_id = p_obra_id;

  IF NOT FOUND OR v_measurement_state <> 'aprovada' THEN
    RAISE EXCEPTION 'A linha tem de pertencer a uma medição aprovada da mesma obra' USING ERRCODE = '23514';
  END IF;

  SELECT el.quantidade_reportada, el.unidade_snapshot, e.versao_contratual_id,
         e.estado, el.linha_orcamento_id
  INTO quantidade_executada, v_execution_unit, v_execution_version,
       v_execution_state, v_execution_budget_line
  FROM public.obras_execucoes_linhas el
  JOIN public.obras_execucoes e
    ON e.id = el.execucao_id AND e.workspace_id = el.workspace_id AND e.obra_id = el.obra_id
  WHERE el.id = p_execucao_linha_id
    AND el.workspace_id = p_workspace_id AND el.obra_id = p_obra_id;

  IF NOT FOUND OR v_execution_state <> 'confirmada' THEN
    RAISE EXCEPTION 'A linha tem de pertencer a uma execução confirmada da mesma obra' USING ERRCODE = '23514';
  END IF;

  IF lower(btrim(v_measurement_unit)) <> lower(btrim(v_execution_unit)) THEN
    RAISE EXCEPTION 'As linhas de medição e execução têm unidades diferentes' USING ERRCODE = '23514';
  END IF;
  IF NOT private.works_contract_lines_same_physical_work(
    v_measurement_budget_line, v_measurement_version,
    v_execution_budget_line, v_execution_version
  ) THEN
    RAISE EXCEPTION 'A linhagem contratual não demonstra que as linhas representam o mesmo trabalho físico' USING ERRCODE = '23514';
  END IF;

  unidade := v_measurement_unit;
  RETURN NEXT;
END;
$function$;
REVOKE ALL ON FUNCTION private.works_validate_reconciliation_pair(uuid,uuid,uuid,uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.works_create_measurement_execution_reconciliation(
  p_workspace_id uuid, p_obra_id uuid,
  p_medicao_linha_id uuid, p_execucao_linha_id uuid,
  p_quantidade_delta numeric, p_justificacao text,
  p_documento_versao_id uuid,
  p_reconciliacao_origem_id uuid DEFAULT NULL
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_id uuid;
  v_unit text;
  v_measurement_qty numeric;
  v_execution_qty numeric;
  v_origin public.obras_medicao_execucao_reconciliacoes%ROWTYPE;
BEGIN
  IF v_actor IS NULL OR NOT private.obras_can_write(p_workspace_id) THEN
    RAISE EXCEPTION 'Autenticação e permissão de escrita na obra são obrigatórias' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.obras_perfis_profissionais p
    WHERE p.workspace_id=p_workspace_id AND p.obra_id=p_obra_id
      AND p.user_id=v_actor AND p.perfil='empreiteiro'
  ) THEN
    RAISE EXCEPTION 'Só o Empreiteiro designado pode propor uma reconciliação' USING ERRCODE = '42501';
  END IF;
  IF p_quantidade_delta IS NULL OR p_quantidade_delta = 0
     OR p_justificacao IS NULL OR length(btrim(p_justificacao)) NOT BETWEEN 1 AND 4000
     OR p_documento_versao_id IS NULL THEN
    RAISE EXCEPTION 'Quantidade, justificação e evidência documental são obrigatórias' USING ERRCODE = '22023';
  END IF;

  SELECT quantidade_medida, quantidade_executada, unidade
    INTO v_measurement_qty, v_execution_qty, v_unit
  FROM private.works_validate_reconciliation_pair(
    p_workspace_id,p_obra_id,p_medicao_linha_id,p_execucao_linha_id
  );

  IF p_reconciliacao_origem_id IS NULL THEN
    IF p_quantidade_delta <= 0 THEN
      RAISE EXCEPTION 'A sobreposição inicial tem de ser positiva' USING ERRCODE = '22023';
    END IF;
    INSERT INTO public.obras_medicao_execucao_reconciliacoes (
      workspace_id,obra_id,medicao_linha_id,execucao_linha_id,tipo_registo,
      quantidade_delta,unidade_snapshot,justificacao,documento_versao_id,created_by
    ) VALUES (
      p_workspace_id,p_obra_id,p_medicao_linha_id,p_execucao_linha_id,'sobreposicao',
      p_quantidade_delta,v_unit,btrim(p_justificacao),p_documento_versao_id,v_actor
    ) RETURNING id INTO v_id;
  ELSE
    SELECT * INTO v_origin
    FROM public.obras_medicao_execucao_reconciliacoes r
    WHERE r.id=p_reconciliacao_origem_id
      AND r.workspace_id=p_workspace_id AND r.obra_id=p_obra_id
      AND r.tipo_registo IN ('sobreposicao','sem_sobreposicao')
    FOR SHARE;
    IF NOT FOUND OR v_origin.medicao_linha_id <> p_medicao_linha_id
       OR v_origin.execucao_linha_id <> p_execucao_linha_id
       OR private.works_reconciliation_state(v_origin.id) <> 'aprovada' THEN
      RAISE EXCEPTION 'O ajuste tem de referenciar uma declaração aprovada das mesmas linhas' USING ERRCODE = '23514';
    END IF;
    INSERT INTO public.obras_medicao_execucao_reconciliacoes (
      workspace_id,obra_id,medicao_linha_id,execucao_linha_id,tipo_registo,
      reconciliacao_origem_id,quantidade_delta,unidade_snapshot,justificacao,
      documento_versao_id,created_by
    ) VALUES (
      p_workspace_id,p_obra_id,p_medicao_linha_id,p_execucao_linha_id,'ajuste',
      p_reconciliacao_origem_id,p_quantidade_delta,v_unit,btrim(p_justificacao),
      p_documento_versao_id,v_actor
    ) RETURNING id INTO v_id;
  END IF;

  INSERT INTO public.obras_medicao_execucao_reconciliacao_eventos (
    reconciliacao_id,workspace_id,obra_id,tipo_evento,actor_id
  ) VALUES (v_id,p_workspace_id,p_obra_id,'criada',v_actor);
  RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.works_create_no_overlap_measurement_execution_reconciliation(
  p_workspace_id uuid,p_obra_id uuid,
  p_medicao_linha_id uuid,p_execucao_linha_id uuid,
  p_justificacao text,p_documento_versao_id uuid
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_id uuid;
  v_unit text;
  v_measurement_qty numeric;
  v_execution_qty numeric;
BEGIN
  IF v_actor IS NULL OR NOT private.obras_can_write(p_workspace_id) THEN
    RAISE EXCEPTION 'Autenticação e permissão de escrita na obra são obrigatórias' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.obras_perfis_profissionais p
    WHERE p.workspace_id=p_workspace_id AND p.obra_id=p_obra_id
      AND p.user_id=v_actor AND p.perfil='empreiteiro'
  ) THEN
    RAISE EXCEPTION 'Só o Empreiteiro designado pode declarar ausência de sobreposição' USING ERRCODE = '42501';
  END IF;
  IF p_justificacao IS NULL OR length(btrim(p_justificacao)) NOT BETWEEN 1 AND 4000
     OR p_documento_versao_id IS NULL THEN
    RAISE EXCEPTION 'Justificação e evidência documental são obrigatórias' USING ERRCODE = '22023';
  END IF;
  SELECT quantidade_medida,quantidade_executada,unidade
    INTO v_measurement_qty,v_execution_qty,v_unit
  FROM private.works_validate_reconciliation_pair(
    p_workspace_id,p_obra_id,p_medicao_linha_id,p_execucao_linha_id
  );
  INSERT INTO public.obras_medicao_execucao_reconciliacoes (
    workspace_id,obra_id,medicao_linha_id,execucao_linha_id,tipo_registo,
    quantidade_delta,unidade_snapshot,justificacao,documento_versao_id,created_by
  ) VALUES (
    p_workspace_id,p_obra_id,p_medicao_linha_id,p_execucao_linha_id,'sem_sobreposicao',
    0,v_unit,btrim(p_justificacao),p_documento_versao_id,v_actor
  ) RETURNING id INTO v_id;
  INSERT INTO public.obras_medicao_execucao_reconciliacao_eventos (
    reconciliacao_id,workspace_id,obra_id,tipo_evento,actor_id
  ) VALUES (v_id,p_workspace_id,p_obra_id,'criada',v_actor);
  RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.works_submit_measurement_execution_reconciliation(
  p_workspace_id uuid,p_obra_id uuid,p_reconciliacao_id uuid
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_row public.obras_medicao_execucao_reconciliacoes%ROWTYPE;
  v_state text;
  v_measurement_qty numeric;
  v_execution_qty numeric;
  v_unit text;
  v_measurement_reserved numeric;
  v_execution_reserved numeric;
  v_measurement_approved numeric;
  v_execution_approved numeric;
  v_origin_net numeric;
BEGIN
  IF v_actor IS NULL OR NOT private.obras_can_write(p_workspace_id) THEN
    RAISE EXCEPTION 'Autenticação e permissão de escrita na obra são obrigatórias' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_row FROM public.obras_medicao_execucao_reconciliacoes r
  WHERE r.id=p_reconciliacao_id AND r.workspace_id=p_workspace_id AND r.obra_id=p_obra_id
  FOR UPDATE;
  IF NOT FOUND OR v_row.created_by <> v_actor THEN
    RAISE EXCEPTION 'Só o autor pode submeter a sua reconciliação' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.obras_perfis_profissionais p
    WHERE p.workspace_id=p_workspace_id AND p.obra_id=p_obra_id
      AND p.user_id=v_actor AND p.perfil='empreiteiro'
  ) THEN
    RAISE EXCEPTION 'Só o Empreiteiro designado pode submeter uma reconciliação' USING ERRCODE = '42501';
  END IF;
  IF private.works_reconciliation_state(p_reconciliacao_id) <> 'rascunho' THEN
    RAISE EXCEPTION 'Só é possível submeter uma reconciliação em rascunho' USING ERRCODE = '23514';
  END IF;

  PERFORM 1 FROM public.obras_medicoes_linhas ml
  WHERE ml.id=v_row.medicao_linha_id ORDER BY ml.id FOR UPDATE;
  PERFORM 1 FROM public.obras_execucoes_linhas el
  WHERE el.id=v_row.execucao_linha_id ORDER BY el.id FOR UPDATE;

  SELECT quantidade_medida,quantidade_executada,unidade
    INTO v_measurement_qty,v_execution_qty,v_unit
  FROM private.works_validate_reconciliation_pair(
    p_workspace_id,p_obra_id,v_row.medicao_linha_id,v_row.execucao_linha_id
  );
  IF v_unit <> v_row.unidade_snapshot THEN
    RAISE EXCEPTION 'A unidade da reconciliação deixou de corresponder às linhas' USING ERRCODE = '23514';
  END IF;

  SELECT COALESCE(sum(r.quantidade_delta),0) INTO v_measurement_approved
  FROM public.obras_medicao_execucao_reconciliacoes r
  WHERE r.workspace_id=p_workspace_id AND r.obra_id=p_obra_id
    AND r.medicao_linha_id=v_row.medicao_linha_id
    AND private.works_reconciliation_state(r.id)='aprovada';
  SELECT COALESCE(sum(r.quantidade_delta),0) INTO v_execution_approved
  FROM public.obras_medicao_execucao_reconciliacoes r
  WHERE r.workspace_id=p_workspace_id AND r.obra_id=p_obra_id
    AND r.execucao_linha_id=v_row.execucao_linha_id
    AND private.works_reconciliation_state(r.id)='aprovada';

  SELECT v_measurement_approved + COALESCE(sum(r.quantidade_delta) FILTER (
           WHERE private.works_reconciliation_state(r.id)='submetida' AND r.quantidade_delta > 0
         ),0)
       + CASE WHEN v_row.quantidade_delta > 0 THEN v_row.quantidade_delta ELSE 0 END
    INTO v_measurement_reserved
  FROM public.obras_medicao_execucao_reconciliacoes r
  WHERE r.workspace_id=p_workspace_id AND r.obra_id=p_obra_id
    AND r.medicao_linha_id=v_row.medicao_linha_id;
  SELECT v_execution_approved + COALESCE(sum(r.quantidade_delta) FILTER (
           WHERE private.works_reconciliation_state(r.id)='submetida' AND r.quantidade_delta > 0
         ),0)
       + CASE WHEN v_row.quantidade_delta > 0 THEN v_row.quantidade_delta ELSE 0 END
    INTO v_execution_reserved
  FROM public.obras_medicao_execucao_reconciliacoes r
  WHERE r.workspace_id=p_workspace_id AND r.obra_id=p_obra_id
    AND r.execucao_linha_id=v_row.execucao_linha_id;

  IF v_measurement_reserved > v_measurement_qty OR v_execution_reserved > v_execution_qty THEN
    RAISE EXCEPTION 'A reconciliação excede a quantidade ainda disponível numa das linhas' USING ERRCODE = '23514';
  END IF;
  IF v_row.quantidade_delta < 0
     AND (v_measurement_approved + v_row.quantidade_delta < 0
       OR v_execution_approved + v_row.quantidade_delta < 0) THEN
    RAISE EXCEPTION 'O ajuste negativo excede a sobreposição aprovada disponível' USING ERRCODE = '23514';
  END IF;
  IF v_row.tipo_registo = 'ajuste' AND v_row.quantidade_delta < 0 THEN
    SELECT COALESCE(sum(r.quantidade_delta),0)
      INTO v_origin_net
    FROM public.obras_medicao_execucao_reconciliacoes r
    WHERE (r.id=v_row.reconciliacao_origem_id OR r.reconciliacao_origem_id=v_row.reconciliacao_origem_id)
      AND (
        private.works_reconciliation_state(r.id)='aprovada'
        OR (private.works_reconciliation_state(r.id)='submetida' AND r.quantidade_delta < 0)
      );
    IF v_origin_net + v_row.quantidade_delta < 0 THEN
      RAISE EXCEPTION 'O ajuste negativo excede o saldo da sobreposição original' USING ERRCODE = '23514';
    END IF;
  END IF;

  INSERT INTO public.obras_medicao_execucao_reconciliacao_eventos (
    reconciliacao_id,workspace_id,obra_id,tipo_evento,actor_id
  ) VALUES (p_reconciliacao_id,p_workspace_id,p_obra_id,'submetida',v_actor);
  RETURN p_reconciliacao_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.works_decide_measurement_execution_reconciliation(
  p_workspace_id uuid,p_obra_id uuid,p_reconciliacao_id uuid,
  p_decisao text,p_observacao text DEFAULT NULL
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_row public.obras_medicao_execucao_reconciliacoes%ROWTYPE;
  v_measurement_qty numeric;
  v_execution_qty numeric;
  v_unit text;
  v_measurement_total numeric;
  v_execution_total numeric;
BEGIN
  IF v_actor IS NULL OR NOT private.obras_can_write(p_workspace_id) THEN
    RAISE EXCEPTION 'Autenticação e permissão de escrita na obra são obrigatórias' USING ERRCODE = '42501';
  END IF;
  IF p_decisao IS NULL OR p_decisao NOT IN ('aprovada','rejeitada') THEN
    RAISE EXCEPTION 'Decisão inválida' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.obras_perfis_profissionais p
    WHERE p.workspace_id=p_workspace_id AND p.obra_id=p_obra_id
      AND p.user_id=v_actor AND p.perfil='fiscal'
  ) OR NOT EXISTS (
    SELECT 1 FROM public.obras_orcamento_aprovadores a
    WHERE a.workspace_id=p_workspace_id AND a.obra_id=p_obra_id AND a.user_id=v_actor
  ) THEN
    RAISE EXCEPTION 'Só o Fiscal designado e aprovador da obra pode decidir reconciliações' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_row FROM public.obras_medicao_execucao_reconciliacoes r
  WHERE r.id=p_reconciliacao_id AND r.workspace_id=p_workspace_id AND r.obra_id=p_obra_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Reconciliação não encontrada' USING ERRCODE = 'P0002'; END IF;
  IF v_row.created_by = v_actor THEN
    RAISE EXCEPTION 'O autor não pode aprovar ou rejeitar a própria reconciliação' USING ERRCODE = '42501';
  END IF;
  IF private.works_reconciliation_state(p_reconciliacao_id) <> 'submetida' THEN
    RAISE EXCEPTION 'Só é possível decidir reconciliações submetidas' USING ERRCODE = '23514';
  END IF;

  PERFORM 1 FROM public.obras_medicoes_linhas ml
  WHERE ml.id=v_row.medicao_linha_id ORDER BY ml.id FOR UPDATE;
  PERFORM 1 FROM public.obras_execucoes_linhas el
  WHERE el.id=v_row.execucao_linha_id ORDER BY el.id FOR UPDATE;

  SELECT quantidade_medida,quantidade_executada,unidade
    INTO v_measurement_qty,v_execution_qty,v_unit
  FROM private.works_validate_reconciliation_pair(
    p_workspace_id,p_obra_id,v_row.medicao_linha_id,v_row.execucao_linha_id
  );
  IF p_decisao='aprovada' THEN
    SELECT COALESCE(sum(r.quantidade_delta),0) INTO v_measurement_total
    FROM public.obras_medicao_execucao_reconciliacoes r
    WHERE r.workspace_id=p_workspace_id AND r.obra_id=p_obra_id
      AND r.medicao_linha_id=v_row.medicao_linha_id
      AND private.works_reconciliation_state(r.id)='aprovada';
    SELECT COALESCE(sum(r.quantidade_delta),0) INTO v_execution_total
    FROM public.obras_medicao_execucao_reconciliacoes r
    WHERE r.workspace_id=p_workspace_id AND r.obra_id=p_obra_id
      AND r.execucao_linha_id=v_row.execucao_linha_id
      AND private.works_reconciliation_state(r.id)='aprovada';

    SELECT v_measurement_total
      + COALESCE(sum(r.quantidade_delta) FILTER (
          WHERE private.works_reconciliation_state(r.id)='submetida' AND r.quantidade_delta > 0
        ),0)
      + CASE WHEN v_row.quantidade_delta < 0 THEN v_row.quantidade_delta ELSE 0 END
      INTO v_measurement_total
    FROM public.obras_medicao_execucao_reconciliacoes r
    WHERE r.workspace_id=p_workspace_id AND r.obra_id=p_obra_id
      AND r.medicao_linha_id=v_row.medicao_linha_id;
    SELECT v_execution_total
      + COALESCE(sum(r.quantidade_delta) FILTER (
          WHERE private.works_reconciliation_state(r.id)='submetida' AND r.quantidade_delta > 0
        ),0)
      + CASE WHEN v_row.quantidade_delta < 0 THEN v_row.quantidade_delta ELSE 0 END
      INTO v_execution_total
    FROM public.obras_medicao_execucao_reconciliacoes r
    WHERE r.workspace_id=p_workspace_id AND r.obra_id=p_obra_id
      AND r.execucao_linha_id=v_row.execucao_linha_id;

    IF v_measurement_total < 0 OR v_execution_total < 0
       OR v_measurement_total > v_measurement_qty
       OR v_execution_total > v_execution_qty THEN
      RAISE EXCEPTION 'A decisão excederia os limites quantitativos de uma das linhas' USING ERRCODE = '23514';
    END IF;
    IF v_row.tipo_registo = 'ajuste' AND v_row.quantidade_delta < 0 THEN
      SELECT COALESCE(sum(r.quantidade_delta),0)
        INTO v_measurement_total
      FROM public.obras_medicao_execucao_reconciliacoes r
      WHERE (r.id=v_row.reconciliacao_origem_id OR r.reconciliacao_origem_id=v_row.reconciliacao_origem_id)
        AND (
          private.works_reconciliation_state(r.id)='aprovada'
          OR (private.works_reconciliation_state(r.id)='submetida' AND r.quantidade_delta < 0)
        );
      IF v_measurement_total < 0 THEN
        RAISE EXCEPTION 'A decisão excederia o saldo da sobreposição original' USING ERRCODE = '23514';
      END IF;
    END IF;
  END IF;

  INSERT INTO public.obras_medicao_execucao_reconciliacao_eventos (
    reconciliacao_id,workspace_id,obra_id,tipo_evento,actor_id,observacao
  ) VALUES (
    p_reconciliacao_id,p_workspace_id,p_obra_id,p_decisao,v_actor,
    NULLIF(btrim(p_observacao),'')
  );
  RETURN p_reconciliacao_id;
END;
$function$;

REVOKE ALL ON FUNCTION private.works_create_no_overlap_measurement_execution_reconciliation(uuid,uuid,uuid,uuid,text,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.works_create_no_overlap_measurement_execution_reconciliation(uuid,uuid,uuid,uuid,text,uuid) TO authenticated;
REVOKE ALL ON FUNCTION private.works_create_measurement_execution_reconciliation(uuid,uuid,uuid,uuid,numeric,text,uuid,uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.works_submit_measurement_execution_reconciliation(uuid,uuid,uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.works_decide_measurement_execution_reconciliation(uuid,uuid,uuid,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.works_create_measurement_execution_reconciliation(uuid,uuid,uuid,uuid,numeric,text,uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.works_submit_measurement_execution_reconciliation(uuid,uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.works_decide_measurement_execution_reconciliation(uuid,uuid,uuid,text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.works_create_measurement_execution_reconciliation(
  p_workspace_id uuid,p_obra_id uuid,p_medicao_linha_id uuid,p_execucao_linha_id uuid,
  p_quantidade_delta numeric,p_justificacao text,p_documento_versao_id uuid,
  p_reconciliacao_origem_id uuid DEFAULT NULL
)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $function$
  SELECT private.works_create_measurement_execution_reconciliation(
    p_workspace_id,p_obra_id,p_medicao_linha_id,p_execucao_linha_id,
    p_quantidade_delta,p_justificacao,p_documento_versao_id,p_reconciliacao_origem_id
  );
$function$;
CREATE OR REPLACE FUNCTION public.works_create_no_overlap_measurement_execution_reconciliation(
  p_workspace_id uuid,p_obra_id uuid,p_medicao_linha_id uuid,p_execucao_linha_id uuid,
  p_justificacao text,p_documento_versao_id uuid
)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $function$
  SELECT private.works_create_no_overlap_measurement_execution_reconciliation(
    p_workspace_id,p_obra_id,p_medicao_linha_id,p_execucao_linha_id,p_justificacao,p_documento_versao_id
  );
$function$;
REVOKE ALL ON FUNCTION public.works_create_no_overlap_measurement_execution_reconciliation(uuid,uuid,uuid,uuid,text,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.works_create_no_overlap_measurement_execution_reconciliation(uuid,uuid,uuid,uuid,text,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.works_submit_measurement_execution_reconciliation(
  p_workspace_id uuid,p_obra_id uuid,p_reconciliacao_id uuid
)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $function$
  SELECT private.works_submit_measurement_execution_reconciliation(
    p_workspace_id,p_obra_id,p_reconciliacao_id
  );
$function$;
CREATE OR REPLACE FUNCTION public.works_decide_measurement_execution_reconciliation(
  p_workspace_id uuid,p_obra_id uuid,p_reconciliacao_id uuid,
  p_decisao text,p_observacao text DEFAULT NULL
)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $function$
  SELECT private.works_decide_measurement_execution_reconciliation(
    p_workspace_id,p_obra_id,p_reconciliacao_id,p_decisao,p_observacao
  );
$function$;

REVOKE ALL ON FUNCTION public.works_create_measurement_execution_reconciliation(uuid,uuid,uuid,uuid,numeric,text,uuid,uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.works_submit_measurement_execution_reconciliation(uuid,uuid,uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.works_decide_measurement_execution_reconciliation(uuid,uuid,uuid,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.works_create_measurement_execution_reconciliation(uuid,uuid,uuid,uuid,numeric,text,uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.works_submit_measurement_execution_reconciliation(uuid,uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.works_decide_measurement_execution_reconciliation(uuid,uuid,uuid,text,text) TO authenticated;

COMMENT ON TABLE public.obras_medicao_execucao_reconciliacoes IS
  'Sobreposições físicas entre linhas de medição aprovada e execução confirmada; ajustes são deltas imutáveis ligados à sobreposição original.';
COMMENT ON TABLE public.obras_medicao_execucao_reconciliacao_eventos IS
  'Workflow append-only de criação, submissão e decisão das reconciliações; o estado actual é derivado do último evento.';

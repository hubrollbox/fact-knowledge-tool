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


CREATE OR REPLACE FUNCTION private.works_get_contract_line_reconciliation_summary(
  p_workspace_id uuid,p_obra_id uuid,p_versao_contratual_id uuid
)
RETURNS TABLE (
  linha_orcamento_id uuid,
  quantidade_medida numeric,
  quantidade_executada numeric,
  quantidade_sobreposta numeric,
  quantidade_fisica_total numeric,
  reconciliacao_completa boolean,
  pares_pendentes integer,
  fontes_sem_linhagem integer
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_orcamento_id uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT private.obras_can_read(p_workspace_id) THEN
    RAISE EXCEPTION 'Autenticação e permissão de leitura na obra são obrigatórias' USING ERRCODE = '42501';
  END IF;
  SELECT v.orcamento_id INTO v_orcamento_id
  FROM public.obras_orcamento_versoes v
  WHERE v.id=p_versao_contratual_id
    AND v.workspace_id=p_workspace_id AND v.obra_id=p_obra_id
    AND v.estado='aprovado';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'A versão de referência tem de estar aprovada e pertencer à obra' USING ERRCODE = '23514';
  END IF;

  RETURN QUERY
  WITH RECURSIVE measurement_sources AS (
    SELECT 'medicao'::text AS source_kind,ml.id AS source_record_id,ml.linha_orcamento_id AS source_contract_line_id,
      m.versao_contratual_id AS source_version_id,ml.quantidade_periodo AS quantity,
      ml.unidade_snapshot AS unit
    FROM public.obras_medicoes_linhas ml
    JOIN public.obras_medicoes m
      ON m.id=ml.medicao_id AND m.workspace_id=ml.workspace_id AND m.obra_id=ml.obra_id
    WHERE ml.workspace_id=p_workspace_id AND ml.obra_id=p_obra_id
      AND m.orcamento_id=v_orcamento_id AND m.estado='aprovada'
  ),
  execution_sources AS (
    SELECT 'execucao'::text AS source_kind,el.id AS source_record_id,el.linha_orcamento_id AS source_contract_line_id,
      e.versao_contratual_id AS source_version_id,el.quantidade_reportada AS quantity,
      el.unidade_snapshot AS unit
    FROM public.obras_execucoes_linhas el
    JOIN public.obras_execucoes e
      ON e.id=el.execucao_id AND e.workspace_id=el.workspace_id AND e.obra_id=el.obra_id
    WHERE el.workspace_id=p_workspace_id AND el.obra_id=p_obra_id
      AND e.orcamento_id=v_orcamento_id AND e.estado='confirmada'
  ),
  source_lines AS (
    SELECT source_kind,source_contract_line_id,source_version_id FROM measurement_sources
    UNION
    SELECT source_kind,source_contract_line_id,source_version_id FROM execution_sources
  ),
  lineage_map(source_kind,source_contract_line_id,source_version_id,current_contract_line_id,current_version_id) AS (
    SELECT s.source_kind,s.source_contract_line_id,s.source_version_id,s.source_contract_line_id,s.source_version_id
    FROM source_lines s
    UNION
    SELECT lm.source_kind,lm.source_contract_line_id,lm.source_version_id,l.linha_destino_id,l.versao_destino_id
    FROM lineage_map lm
    JOIN public.obras_orcamento_linhas_linhagem l
      ON l.linha_origem_id=lm.current_contract_line_id
     AND l.versao_origem_id=lm.current_version_id
     AND l.workspace_id=p_workspace_id AND l.obra_id=p_obra_id
    WHERE l.linha_destino_id IS NOT NULL
      AND l.tipo_relacao IN ('mantida','reduzida','redefinida')
  ),
  target_lines AS (
    SELECT l.id,l.unidade
    FROM public.obras_orcamento_linhas l
    WHERE l.workspace_id=p_workspace_id AND l.obra_id=p_obra_id
      AND l.orcamento_versao_id=p_versao_contratual_id
      AND l.tipo_linha='quantidade'
  ),
  mapped_measurements AS (
    SELECT ms.source_record_id,lm.current_contract_line_id AS target_line_id,ms.quantity,ms.unit
    FROM measurement_sources ms
    JOIN lineage_map lm
      ON lm.source_kind='medicao'
     AND lm.source_contract_line_id=ms.source_contract_line_id
     AND lm.source_version_id=ms.source_version_id
     AND lm.current_version_id=p_versao_contratual_id
  ),
  mapped_executions AS (
    SELECT es.source_record_id,lm.current_contract_line_id AS target_line_id,es.quantity,es.unit
    FROM execution_sources es
    JOIN lineage_map lm
      ON lm.source_kind='execucao'
     AND lm.source_contract_line_id=es.source_contract_line_id
     AND lm.source_version_id=es.source_version_id
     AND lm.current_version_id=p_versao_contratual_id
  ),
  measurement_totals AS (
    SELECT target_line_id,sum(quantity)::numeric AS total
    FROM mapped_measurements GROUP BY target_line_id
  ),
  execution_totals AS (
    SELECT target_line_id,sum(quantity)::numeric AS total
    FROM mapped_executions GROUP BY target_line_id
  ),
  candidate_pairs AS (
    SELECT m.target_line_id,m.source_record_id AS medicao_linha_id,
      e.source_record_id AS execucao_linha_id
    FROM mapped_measurements m
    JOIN mapped_executions e ON e.target_line_id=m.target_line_id
  ),
  classified_pairs AS (
    SELECT p.target_line_id,
      CASE WHEN base.id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.obras_medicao_execucao_reconciliacoes pending
        WHERE pending.reconciliacao_origem_id=base.id
          AND private.works_reconciliation_state(pending.id)='submetida'
      ) THEN base.id END AS classified_base_id,
      CASE WHEN base.id IS NULL THEN 0::numeric ELSE COALESCE((
        SELECT sum(r.quantidade_delta)::numeric
        FROM public.obras_medicao_execucao_reconciliacoes r
        WHERE (r.id=base.id OR r.reconciliacao_origem_id=base.id)
          AND private.works_reconciliation_state(r.id)='aprovada'
      ),0::numeric) END AS overlap
    FROM candidate_pairs p
    LEFT JOIN public.obras_medicao_execucao_reconciliacoes base
      ON base.workspace_id=p_workspace_id AND base.obra_id=p_obra_id
     AND base.medicao_linha_id=p.medicao_linha_id
     AND base.execucao_linha_id=p.execucao_linha_id
     AND base.tipo_registo IN ('sobreposicao','sem_sobreposicao')
     AND private.works_reconciliation_state(base.id)='aprovada'
  ),
  pair_stats AS (
    SELECT target_line_id,count(*)::integer AS pair_count,
      count(classified_base_id)::integer AS classified_count,
      COALESCE(sum(overlap),0::numeric) AS overlap_total
    FROM classified_pairs GROUP BY target_line_id
  ),
  unit_checks AS (
    SELECT t.id AS target_line_id,
      NOT EXISTS (
        SELECT 1 FROM mapped_measurements m
        WHERE m.target_line_id=t.id AND lower(btrim(m.unit))<>lower(btrim(t.unidade))
      ) AND NOT EXISTS (
        SELECT 1 FROM mapped_executions e
        WHERE e.target_line_id=t.id AND lower(btrim(e.unit))<>lower(btrim(t.unidade))
      ) AS units_ok
    FROM target_lines t
  ),
  unmapped_sources AS (
    SELECT count(*)::integer AS total
    FROM source_lines s
    WHERE s.source_version_id<>p_versao_contratual_id
      AND NOT EXISTS (
        SELECT 1 FROM lineage_map lm
        WHERE lm.source_kind=s.source_kind
          AND lm.source_contract_line_id=s.source_contract_line_id
          AND lm.source_version_id=s.source_version_id
          AND lm.current_version_id=p_versao_contratual_id
      )
  ),
  line_totals AS (
    SELECT t.id AS line_id,
      COALESCE(mt.total,0::numeric) AS measured,
      COALESCE(et.total,0::numeric) AS executed,
      COALESCE(ps.overlap_total,0::numeric) AS overlap,
      COALESCE(ps.pair_count,0)::integer AS pair_count,
      COALESCE(ps.classified_count,0)::integer AS classified_count,
      uc.units_ok,
      us.total AS unmapped
    FROM target_lines t
    LEFT JOIN measurement_totals mt ON mt.target_line_id=t.id
    LEFT JOIN execution_totals et ON et.target_line_id=t.id
    LEFT JOIN pair_stats ps ON ps.target_line_id=t.id
    JOIN unit_checks uc ON uc.target_line_id=t.id
    CROSS JOIN unmapped_sources us
  )
  SELECT lt.line_id,lt.measured,lt.executed,lt.overlap,
    CASE WHEN lt.units_ok AND lt.unmapped=0
      AND (lt.measured=0 OR lt.executed=0 OR lt.pair_count=lt.classified_count)
      THEN lt.measured+lt.executed-lt.overlap ELSE NULL END,
    (lt.units_ok AND lt.unmapped=0
      AND (lt.measured=0 OR lt.executed=0 OR lt.pair_count=lt.classified_count)),
    GREATEST(lt.pair_count-lt.classified_count,0)::integer,
    lt.unmapped
  FROM line_totals lt
  ORDER BY lt.line_id;
END;
$function$;
REVOKE ALL ON FUNCTION private.works_get_contract_line_reconciliation_summary(uuid,uuid,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.works_get_contract_line_reconciliation_summary(uuid,uuid,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.works_get_contract_line_reconciliation_summary(
  p_workspace_id uuid,p_obra_id uuid,p_versao_contratual_id uuid
)
RETURNS TABLE (
  linha_orcamento_id uuid,
  quantidade_medida numeric,
  quantidade_executada numeric,
  quantidade_sobreposta numeric,
  quantidade_fisica_total numeric,
  reconciliacao_completa boolean,
  pares_pendentes integer,
  fontes_sem_linhagem integer
)
LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $function$
  SELECT * FROM private.works_get_contract_line_reconciliation_summary(
    p_workspace_id,p_obra_id,p_versao_contratual_id
  );
$function$;
REVOKE ALL ON FUNCTION public.works_get_contract_line_reconciliation_summary(uuid,uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.works_get_contract_line_reconciliation_summary(uuid,uuid,uuid) TO authenticated;

COMMENT ON TABLE public.obras_medicao_execucao_reconciliacoes IS
  'Sobreposições físicas entre linhas de medição aprovada e execução confirmada; ajustes são deltas imutáveis ligados à sobreposição original.';
COMMENT ON TABLE public.obras_medicao_execucao_reconciliacao_eventos IS
  'Workflow append-only de criação, submissão e decisão das reconciliações; o estado actual é derivado do último evento.';

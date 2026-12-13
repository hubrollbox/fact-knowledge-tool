-- Correct the reconciliation decision rule to follow issue #576.
-- Decision requires workspace write access and explicit approver assignment;
-- professional Fiscal/Empreiteiro profiles are not Core security roles.
-- Align reconciliation decisions with the approved Core permission model.
-- Any workspace writer explicitly assigned as approver may decide, except the record author.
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
    SELECT 1 FROM public.obras_orcamento_aprovadores a
    WHERE a.workspace_id=p_workspace_id AND a.obra_id=p_obra_id AND a.user_id=v_actor
  ) THEN
    RAISE EXCEPTION 'Só um aprovador designado pode decidir reconciliações' USING ERRCODE = '42501';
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

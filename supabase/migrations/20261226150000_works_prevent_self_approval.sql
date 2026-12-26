-- FKT Works: separate authorship from approval/confirmation.
-- An assigned approver must not decide a measurement or execution they authored.
BEGIN;

CREATE OR REPLACE FUNCTION private.works_decide_measurement(
  p_workspace_id uuid, p_obra_id uuid, p_medicao_id uuid,
  p_decisao text, p_observacao text DEFAULT NULL
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_row public.obras_medicoes%ROWTYPE;
  v_state text;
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
    RAISE EXCEPTION 'Só o aprovador designado da obra pode decidir medições' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_row FROM public.obras_medicoes m
  WHERE m.id=p_medicao_id AND m.workspace_id=p_workspace_id AND m.obra_id=p_obra_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Medição não encontrada' USING ERRCODE = 'P0002'; END IF;
  IF v_row.created_by = v_actor THEN
    RAISE EXCEPTION 'O autor não pode decidir a sua própria medição' USING ERRCODE = '42501';
  END IF;
  IF v_row.estado <> 'submetida' THEN
    RAISE EXCEPTION 'Só é possível decidir medições submetidas' USING ERRCODE = '23514';
  END IF;
  v_state := p_decisao;
  UPDATE public.obras_medicoes
  SET estado=v_state, decidida_por=v_actor, decidida_em=clock_timestamp(),
      observacao_decisao=NULLIF(btrim(p_observacao),'')
  WHERE id=p_medicao_id AND workspace_id=p_workspace_id AND obra_id=p_obra_id;
  INSERT INTO public.obras_medicao_eventos (
    medicao_id,workspace_id,obra_id,tipo_evento,actor_id,dados_anteriores,dados_novos,resumo
  ) VALUES (
    p_medicao_id,p_workspace_id,p_obra_id,p_decisao,v_actor,
    jsonb_build_object('estado','submetida'),
    jsonb_build_object('estado',v_state,'observacao',NULLIF(btrim(p_observacao),'')),
    CASE WHEN p_decisao='aprovada' THEN 'Medição aprovada pelo aprovador designado' ELSE 'Medição rejeitada pelo aprovador designado' END
  );
  RETURN p_medicao_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.works_decide_execution(
  p_workspace_id uuid, p_obra_id uuid, p_execucao_id uuid,
  p_decisao text, p_observacao text DEFAULT NULL
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_row public.obras_execucoes%ROWTYPE;
BEGIN
  IF v_actor IS NULL OR NOT private.obras_can_write(p_workspace_id) THEN
    RAISE EXCEPTION 'Autenticação e permissão de escrita na obra são obrigatórias' USING ERRCODE = '42501';
  END IF;
  IF p_decisao IS NULL OR p_decisao NOT IN ('confirmada','rejeitada') THEN
    RAISE EXCEPTION 'Decisão inválida' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.obras_orcamento_aprovadores a
    WHERE a.workspace_id=p_workspace_id AND a.obra_id=p_obra_id AND a.user_id=v_actor
  ) THEN
    RAISE EXCEPTION 'Só o aprovador designado da obra pode confirmar execução' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_row FROM public.obras_execucoes e
  WHERE e.id=p_execucao_id AND e.workspace_id=p_workspace_id AND e.obra_id=p_obra_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Registo de execução não encontrado' USING ERRCODE = 'P0002'; END IF;
  IF v_row.created_by = v_actor THEN
    RAISE EXCEPTION 'O autor não pode decidir a sua própria execução' USING ERRCODE = '42501';
  END IF;
  IF v_row.estado <> 'submetida' THEN
    RAISE EXCEPTION 'Só é possível decidir execução submetida' USING ERRCODE = '23514';
  END IF;
  UPDATE public.obras_execucoes
  SET estado=p_decisao,confirmada_por=v_actor,confirmada_em=clock_timestamp(),
      observacao_confirmacao=NULLIF(btrim(p_observacao),'')
  WHERE id=p_execucao_id AND workspace_id=p_workspace_id AND obra_id=p_obra_id;
  INSERT INTO public.obras_execucao_eventos (
    execucao_id,workspace_id,obra_id,tipo_evento,actor_id,dados_anteriores,dados_novos,resumo
  ) VALUES (
    p_execucao_id,p_workspace_id,p_obra_id,p_decisao,v_actor,
    jsonb_build_object('estado','submetida'),
    jsonb_build_object('estado',p_decisao,'observacao',NULLIF(btrim(p_observacao),'')),
    CASE WHEN p_decisao='confirmada' THEN 'Execução reportada confirmada pelo aprovador designado' ELSE 'Execução reportada rejeitada pelo aprovador designado' END
  );
  RETURN p_execucao_id;
END;
$function$;

COMMIT;

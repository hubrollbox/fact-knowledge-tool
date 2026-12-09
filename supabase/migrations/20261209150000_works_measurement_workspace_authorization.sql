-- FKT Core #576 / Works #139
-- Replace legacy Fiscal/Empreiteiro security roles with Core workspace write access,
-- authorship for creation/submission, and explicit approver assignment for decisions.
-- No data migration and no change to the official Supabase database is performed here.

-- FKT Works #139 — transactional measurement and execution workflows.
-- Creation and submission require workspace write permission and record authorship.
-- Decisions require explicit approver assignment and workspace write permission.
-- No invoice, certification or payment is implied by these states.

CREATE OR REPLACE FUNCTION private.works_create_measurement(
  p_workspace_id uuid, p_obra_id uuid, p_orcamento_id uuid,
  p_versao_contratual_id uuid, p_periodo_inicio date, p_periodo_fim date,
  p_data_medicao date, p_observacao text, p_linhas jsonb, p_referencias jsonb
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_id uuid;
  v_item jsonb;
  v_ref jsonb;
  v_count integer := 0;
BEGIN
  IF v_actor IS NULL OR NOT private.obras_can_write(p_workspace_id) THEN
    RAISE EXCEPTION 'Autenticação e permissão de escrita na obra são obrigatórias' USING ERRCODE = '42501';
  END IF;
  IF p_linhas IS NULL OR jsonb_typeof(p_linhas) <> 'array' THEN
    RAISE EXCEPTION 'As linhas da medição têm de ser uma lista' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(p_linhas)=0 THEN
    RAISE EXCEPTION 'A medição exige pelo menos uma linha' USING ERRCODE = '22023';
  END IF;
  IF p_referencias IS NOT NULL AND jsonb_typeof(p_referencias) <> 'array' THEN
    RAISE EXCEPTION 'As referências têm de ser uma lista' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.obras_orcamento_versoes v
    WHERE v.id=p_versao_contratual_id AND v.orcamento_id=p_orcamento_id
      AND v.workspace_id=p_workspace_id AND v.obra_id=p_obra_id AND v.estado='aprovado'
  ) THEN
    RAISE EXCEPTION 'A medição tem de usar uma versão contratual aprovada' USING ERRCODE = '23514';
  END IF;

  INSERT INTO public.obras_medicoes (
    workspace_id, obra_id, orcamento_id, versao_contratual_id,
    periodo_inicio, periodo_fim, data_medicao, observacao, created_by
  ) VALUES (
    p_workspace_id, p_obra_id, p_orcamento_id, p_versao_contratual_id,
    p_periodo_inicio, p_periodo_fim, p_data_medicao, NULLIF(btrim(p_observacao),''), v_actor
  ) RETURNING id INTO v_id;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_linhas)
  LOOP
    IF NULLIF(v_item->>'linha_orcamento_id','') IS NULL
       OR NULLIF(v_item->>'quantidade_periodo','') IS NULL THEN
      RAISE EXCEPTION 'Cada linha exige linha_orcamento_id e quantidade_periodo' USING ERRCODE = '22023';
    END IF;
    INSERT INTO public.obras_medicoes_linhas (
      medicao_id, workspace_id, obra_id, linha_orcamento_id,
      quantidade_periodo, unidade_snapshot, descricao_snapshot, observacao, created_by
    ) VALUES (
      v_id, p_workspace_id, p_obra_id, (v_item->>'linha_orcamento_id')::uuid,
      (v_item->>'quantidade_periodo')::numeric, 'a validar', 'a validar',
      NULLIF(btrim(v_item->>'observacao'),''), v_actor
    );
    v_count := v_count + 1;
  END LOOP;

  FOR v_ref IN SELECT value FROM jsonb_array_elements(COALESCE(p_referencias,'[]'::jsonb))
  LOOP
    IF NULLIF(v_ref->>'id','') IS NULL OR v_ref->>'tipo' NOT IN ('visita','ocorrencia','acao','documento_versao') THEN
      RAISE EXCEPTION 'Referência inválida: indique tipo e id suportados' USING ERRCODE = '22023';
    END IF;
    INSERT INTO public.obras_medicao_referencias (
      medicao_id, workspace_id, obra_id, visita_id, ocorrencia_id, acao_id, documento_versao_id, created_by
    ) VALUES (
      v_id, p_workspace_id, p_obra_id,
      CASE WHEN v_ref->>'tipo'='visita' THEN (v_ref->>'id')::uuid END,
      CASE WHEN v_ref->>'tipo'='ocorrencia' THEN (v_ref->>'id')::uuid END,
      CASE WHEN v_ref->>'tipo'='acao' THEN (v_ref->>'id')::uuid END,
      CASE WHEN v_ref->>'tipo'='documento_versao' THEN (v_ref->>'id')::uuid END,
      v_actor
    );
  END LOOP;

  INSERT INTO public.obras_medicao_eventos (
    medicao_id, workspace_id, obra_id, tipo_evento, actor_id, dados_novos, resumo
  ) VALUES (
    v_id, p_workspace_id, p_obra_id, 'criada', v_actor,
    jsonb_build_object('estado','rascunho','linhas',v_count,'periodo_inicio',p_periodo_inicio,'periodo_fim',p_periodo_fim),
    'Medição criada em rascunho'
  );
  RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.works_submit_measurement(
  p_workspace_id uuid, p_obra_id uuid, p_medicao_id uuid
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_row public.obras_medicoes%ROWTYPE;
BEGIN
  IF v_actor IS NULL OR NOT private.obras_can_write(p_workspace_id) THEN
    RAISE EXCEPTION 'Autenticação e permissão de escrita na obra são obrigatórias' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_row FROM public.obras_medicoes m
  WHERE m.id=p_medicao_id AND m.workspace_id=p_workspace_id AND m.obra_id=p_obra_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Medição não encontrada' USING ERRCODE = 'P0002'; END IF;
  IF v_row.estado <> 'rascunho' OR v_row.created_by <> v_actor THEN
    RAISE EXCEPTION 'Só o autor pode submeter a sua medição em rascunho' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.obras_medicoes_linhas l WHERE l.medicao_id=p_medicao_id) THEN
    RAISE EXCEPTION 'Não é possível submeter uma medição sem linhas' USING ERRCODE = '23514';
  END IF;
  UPDATE public.obras_medicoes
  SET estado='submetida', submetida_por=v_actor, submetida_em=clock_timestamp()
  WHERE id=p_medicao_id AND workspace_id=p_workspace_id AND obra_id=p_obra_id;
  INSERT INTO public.obras_medicao_eventos (
    medicao_id,workspace_id,obra_id,tipo_evento,actor_id,dados_anteriores,dados_novos,resumo
  ) VALUES (
    p_medicao_id,p_workspace_id,p_obra_id,'submetida',v_actor,
    jsonb_build_object('estado','rascunho'),
    jsonb_build_object('estado','submetida','submetida_por',v_actor),
    'Medição submetida para validação do aprovador designado'
  );
  RETURN p_medicao_id;
END;
$function$;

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

CREATE OR REPLACE FUNCTION private.works_create_execution(
  p_workspace_id uuid, p_obra_id uuid, p_orcamento_id uuid,
  p_versao_contratual_id uuid, p_periodo_inicio date, p_periodo_fim date,
  p_data_execucao date, p_observacao text, p_linhas jsonb
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_id uuid;
  v_item jsonb;
  v_count integer := 0;
BEGIN
  IF v_actor IS NULL OR NOT private.obras_can_write(p_workspace_id) THEN
    RAISE EXCEPTION 'Autenticação e permissão de escrita na obra são obrigatórias' USING ERRCODE = '42501';
  END IF;
  IF p_linhas IS NULL OR jsonb_typeof(p_linhas) <> 'array' THEN
    RAISE EXCEPTION 'As linhas de execução têm de ser uma lista' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(p_linhas)=0 THEN
    RAISE EXCEPTION 'O registo de execução exige pelo menos uma linha' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.obras_orcamento_versoes v
    WHERE v.id=p_versao_contratual_id AND v.orcamento_id=p_orcamento_id
      AND v.workspace_id=p_workspace_id AND v.obra_id=p_obra_id AND v.estado='aprovado'
  ) THEN
    RAISE EXCEPTION 'A execução tem de usar uma versão contratual aprovada' USING ERRCODE = '23514';
  END IF;
  INSERT INTO public.obras_execucoes (
    workspace_id,obra_id,orcamento_id,versao_contratual_id,
    periodo_inicio,periodo_fim,data_execucao,observacao,created_by
  ) VALUES (
    p_workspace_id,p_obra_id,p_orcamento_id,p_versao_contratual_id,
    p_periodo_inicio,p_periodo_fim,p_data_execucao,NULLIF(btrim(p_observacao),''),v_actor
  ) RETURNING id INTO v_id;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_linhas)
  LOOP
    IF NULLIF(v_item->>'linha_orcamento_id','') IS NULL
       OR NULLIF(v_item->>'quantidade_reportada','') IS NULL THEN
      RAISE EXCEPTION 'Cada linha exige linha_orcamento_id e quantidade_reportada' USING ERRCODE = '22023';
    END IF;
    INSERT INTO public.obras_execucoes_linhas (
      execucao_id,workspace_id,obra_id,linha_orcamento_id,
      quantidade_reportada,unidade_snapshot,descricao_snapshot,observacao,created_by
    ) VALUES (
      v_id,p_workspace_id,p_obra_id,(v_item->>'linha_orcamento_id')::uuid,
      (v_item->>'quantidade_reportada')::numeric,'a validar','a validar',
      NULLIF(btrim(v_item->>'observacao'),''),v_actor
    );
    v_count := v_count + 1;
  END LOOP;
  INSERT INTO public.obras_execucao_eventos (
    execucao_id,workspace_id,obra_id,tipo_evento,actor_id,dados_novos,resumo
  ) VALUES (
    v_id,p_workspace_id,p_obra_id,'criada',v_actor,
    jsonb_build_object('estado','rascunho','linhas',v_count,'periodo_inicio',p_periodo_inicio,'periodo_fim',p_periodo_fim),
    'Execução reportada criada em rascunho'
  );
  RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.works_submit_execution(
  p_workspace_id uuid, p_obra_id uuid, p_execucao_id uuid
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
  SELECT * INTO v_row FROM public.obras_execucoes e
  WHERE e.id=p_execucao_id AND e.workspace_id=p_workspace_id AND e.obra_id=p_obra_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Registo de execução não encontrado' USING ERRCODE = 'P0002'; END IF;
  IF v_row.estado <> 'rascunho' OR v_row.created_by <> v_actor THEN
    RAISE EXCEPTION 'Só o autor pode submeter o seu registo de execução em rascunho' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.obras_execucoes_linhas l WHERE l.execucao_id=p_execucao_id) THEN
    RAISE EXCEPTION 'Não é possível submeter execução sem linhas' USING ERRCODE = '23514';
  END IF;
  UPDATE public.obras_execucoes
  SET estado='submetida',reportada_por=v_actor,reportada_em=clock_timestamp()
  WHERE id=p_execucao_id AND workspace_id=p_workspace_id AND obra_id=p_obra_id;
  INSERT INTO public.obras_execucao_eventos (
    execucao_id,workspace_id,obra_id,tipo_evento,actor_id,dados_anteriores,dados_novos,resumo
  ) VALUES (
    p_execucao_id,p_workspace_id,p_obra_id,'submetida',v_actor,
    jsonb_build_object('estado','rascunho'),
    jsonb_build_object('estado','submetida','reportada_por',v_actor),
    'Execução reportada submetida para confirmação'
  );
  RETURN p_execucao_id;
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



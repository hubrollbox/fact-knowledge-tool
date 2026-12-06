-- Forward-only replacement of Works measurement/execution/reconciliation
-- authorization. Core workspace write permission is the authorization boundary;
-- draft changes/submissions remain author-only and decisions require explicit
-- per-work approver assignment. Costs authorization is deliberately untouched.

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
    'Medição submetida para validação do Fiscal'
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
    RAISE EXCEPTION 'Só o aprovador designado da obra pode decidir' USING ERRCODE = '42501';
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
    CASE WHEN p_decisao='aprovada' THEN 'Medição aprovada pelo Fiscal' ELSE 'Medição rejeitada pelo Fiscal' END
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
    RAISE EXCEPTION 'Só o aprovador designado da obra pode decidir' USING ERRCODE = '42501';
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
    CASE WHEN p_decisao='confirmada' THEN 'Execução reportada confirmada pelo Fiscal' ELSE 'Execução reportada rejeitada pelo Fiscal' END
  );
  RETURN p_execucao_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.works_update_measurement_draft(
  p_workspace_id uuid, p_obra_id uuid, p_medicao_id uuid,
  p_periodo_inicio date, p_periodo_fim date, p_data_medicao date,
  p_observacao text, p_linhas jsonb, p_referencias jsonb
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_row public.obras_medicoes%ROWTYPE;
v_item jsonb;
  v_ref jsonb;
  v_old jsonb;
  v_new jsonb;
  v_count integer := 0;
BEGIN
  IF v_actor IS NULL OR NOT private.obras_can_write(p_workspace_id) THEN
    RAISE EXCEPTION 'Autenticação e permissão de escrita na obra são obrigatórias' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_row FROM public.obras_medicoes m
  WHERE m.id=p_medicao_id AND m.workspace_id=p_workspace_id AND m.obra_id=p_obra_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Medição não encontrada' USING ERRCODE = 'P0002'; END IF;
  IF v_row.estado <> 'rascunho' OR v_row.created_by <> v_actor THEN
    RAISE EXCEPTION 'Só o autor pode editar a sua medição enquanto estiver em rascunho' USING ERRCODE = '42501';
  END IF;
  IF p_periodo_inicio IS NULL OR p_periodo_fim < p_periodo_inicio
     OR p_data_medicao NOT BETWEEN p_periodo_inicio AND p_periodo_fim THEN
    RAISE EXCEPTION 'Período ou data da medição inválidos' USING ERRCODE = '22023';
  END IF;
  IF p_linhas IS NULL OR jsonb_typeof(p_linhas) <> 'array' OR jsonb_array_length(p_linhas)=0 THEN
    RAISE EXCEPTION 'A medição exige pelo menos uma linha' USING ERRCODE = '22023';
  END IF;
  IF p_referencias IS NOT NULL AND jsonb_typeof(p_referencias) <> 'array' THEN
    RAISE EXCEPTION 'As referências têm de ser uma lista' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.obras_medicoes m
    WHERE m.workspace_id=p_workspace_id AND m.obra_id=p_obra_id
      AND m.versao_contratual_id=v_row.versao_contratual_id
      AND m.periodo_inicio=p_periodo_inicio AND m.periodo_fim=p_periodo_fim
      AND m.id<>p_medicao_id AND m.estado NOT IN ('rejeitada','cancelada')
  ) THEN
    RAISE EXCEPTION 'Já existe uma medição activa para este período e versão contratual' USING ERRCODE = '23505';
  END IF;

  SELECT jsonb_build_object(
    'periodo_inicio',v_row.periodo_inicio,'periodo_fim',v_row.periodo_fim,
    'data_medicao',v_row.data_medicao,'observacao',v_row.observacao,
    'linhas',COALESCE((SELECT jsonb_agg(jsonb_build_object(
      'linha_orcamento_id',l.linha_orcamento_id,'quantidade_periodo',l.quantidade_periodo,
      'observacao',l.observacao
    ) ORDER BY l.created_at,l.id) FROM public.obras_medicoes_linhas l WHERE l.medicao_id=p_medicao_id),'[]'::jsonb),
    'referencias',COALESCE((SELECT jsonb_agg(jsonb_build_object(
      'visita_id',r.visita_id,'ocorrencia_id',r.ocorrencia_id,'acao_id',r.acao_id,
      'documento_versao_id',r.documento_versao_id
    ) ORDER BY r.created_at,r.id) FROM public.obras_medicao_referencias r WHERE r.medicao_id=p_medicao_id),'[]'::jsonb)
  ) INTO v_old;

  UPDATE public.obras_medicoes SET
    periodo_inicio=p_periodo_inicio, periodo_fim=p_periodo_fim,
    data_medicao=p_data_medicao, observacao=NULLIF(btrim(p_observacao),'')
  WHERE id=p_medicao_id AND workspace_id=p_workspace_id AND obra_id=p_obra_id;

  DELETE FROM public.obras_medicoes_linhas WHERE medicao_id=p_medicao_id;
  DELETE FROM public.obras_medicao_referencias WHERE medicao_id=p_medicao_id;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_linhas)
  LOOP
    IF NULLIF(v_item->>'linha_orcamento_id','') IS NULL
       OR NULLIF(v_item->>'quantidade_periodo','') IS NULL THEN
      RAISE EXCEPTION 'Cada linha exige linha_orcamento_id e quantidade_periodo' USING ERRCODE = '22023';
    END IF;
    INSERT INTO public.obras_medicoes_linhas (
      medicao_id,workspace_id,obra_id,linha_orcamento_id,quantidade_periodo,
      unidade_snapshot,descricao_snapshot,observacao,created_by
    ) VALUES (
      p_medicao_id,p_workspace_id,p_obra_id,(v_item->>'linha_orcamento_id')::uuid,
      (v_item->>'quantidade_periodo')::numeric,'a validar','a validar',
      NULLIF(btrim(v_item->>'observacao'),''),v_actor
    );
    v_count := v_count + 1;
  END LOOP;

  FOR v_ref IN SELECT value FROM jsonb_array_elements(COALESCE(p_referencias,'[]'::jsonb))
  LOOP
    IF NULLIF(v_ref->>'id','') IS NULL OR v_ref->>'tipo' NOT IN ('visita','ocorrencia','acao','documento_versao') THEN
      RAISE EXCEPTION 'Referência inválida: indique tipo e id suportados' USING ERRCODE = '22023';
    END IF;
    INSERT INTO public.obras_medicao_referencias (
      medicao_id,workspace_id,obra_id,visita_id,ocorrencia_id,acao_id,documento_versao_id,created_by
    ) VALUES (
      p_medicao_id,p_workspace_id,p_obra_id,
      CASE WHEN v_ref->>'tipo'='visita' THEN (v_ref->>'id')::uuid END,
      CASE WHEN v_ref->>'tipo'='ocorrencia' THEN (v_ref->>'id')::uuid END,
      CASE WHEN v_ref->>'tipo'='acao' THEN (v_ref->>'id')::uuid END,
      CASE WHEN v_ref->>'tipo'='documento_versao' THEN (v_ref->>'id')::uuid END,
      v_actor
    );
  END LOOP;

  SELECT jsonb_build_object(
    'periodo_inicio',p_periodo_inicio,'periodo_fim',p_periodo_fim,
    'data_medicao',p_data_medicao,'observacao',NULLIF(btrim(p_observacao),''),
    'linhas',COALESCE((SELECT jsonb_agg(jsonb_build_object(
      'linha_orcamento_id',l.linha_orcamento_id,'quantidade_periodo',l.quantidade_periodo,
      'observacao',l.observacao
    ) ORDER BY l.created_at,l.id) FROM public.obras_medicoes_linhas l WHERE l.medicao_id=p_medicao_id),'[]'::jsonb),
    'referencias',COALESCE((SELECT jsonb_agg(jsonb_build_object(
      'visita_id',r.visita_id,'ocorrencia_id',r.ocorrencia_id,'acao_id',r.acao_id,
      'documento_versao_id',r.documento_versao_id
    ) ORDER BY r.created_at,r.id) FROM public.obras_medicao_referencias r WHERE r.medicao_id=p_medicao_id),'[]'::jsonb)
  ) INTO v_new;

  INSERT INTO public.obras_medicao_eventos (
    medicao_id,workspace_id,obra_id,tipo_evento,actor_id,dados_anteriores,dados_novos,resumo
  ) VALUES (
    p_medicao_id,p_workspace_id,p_obra_id,'rascunho_editado',v_actor,v_old,v_new,
    'Rascunho da medição editado; versão anterior preservada no histórico'
  );
  RETURN p_medicao_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.works_update_execution_draft(
  p_workspace_id uuid, p_obra_id uuid, p_execucao_id uuid,
  p_periodo_inicio date, p_periodo_fim date, p_data_execucao date,
  p_observacao text, p_linhas jsonb
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_row public.obras_execucoes%ROWTYPE;
v_item jsonb;
  v_old jsonb;
  v_new jsonb;
  v_count integer := 0;
BEGIN
  IF v_actor IS NULL OR NOT private.obras_can_write(p_workspace_id) THEN
    RAISE EXCEPTION 'Autenticação e permissão de escrita na obra são obrigatórias' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_row FROM public.obras_execucoes e
  WHERE e.id=p_execucao_id AND e.workspace_id=p_workspace_id AND e.obra_id=p_obra_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Registo de execução não encontrado' USING ERRCODE = 'P0002'; END IF;
  IF v_row.estado <> 'rascunho' OR v_row.created_by <> v_actor THEN
    RAISE EXCEPTION 'Só o autor pode editar a sua execução enquanto estiver em rascunho' USING ERRCODE = '42501';
  END IF;
  IF p_periodo_inicio IS NULL OR p_periodo_fim < p_periodo_inicio
     OR p_data_execucao NOT BETWEEN p_periodo_inicio AND p_periodo_fim THEN
    RAISE EXCEPTION 'Período ou data da execução inválidos' USING ERRCODE = '22023';
  END IF;
  IF p_linhas IS NULL OR jsonb_typeof(p_linhas) <> 'array' OR jsonb_array_length(p_linhas)=0 THEN
    RAISE EXCEPTION 'A execução exige pelo menos uma linha' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.obras_execucoes e
    WHERE e.workspace_id=p_workspace_id AND e.obra_id=p_obra_id
      AND e.versao_contratual_id=v_row.versao_contratual_id
      AND e.periodo_inicio=p_periodo_inicio AND e.periodo_fim=p_periodo_fim
      AND e.id<>p_execucao_id AND e.estado NOT IN ('rejeitada','cancelada')
  ) THEN
    RAISE EXCEPTION 'Já existe um registo de execução activo para este período e versão contratual' USING ERRCODE = '23505';
  END IF;

  SELECT jsonb_build_object(
    'periodo_inicio',v_row.periodo_inicio,'periodo_fim',v_row.periodo_fim,
    'data_execucao',v_row.data_execucao,'observacao',v_row.observacao,
    'linhas',COALESCE((SELECT jsonb_agg(jsonb_build_object(
      'linha_orcamento_id',l.linha_orcamento_id,'quantidade_reportada',l.quantidade_reportada,
      'observacao',l.observacao
    ) ORDER BY l.created_at,l.id) FROM public.obras_execucoes_linhas l WHERE l.execucao_id=p_execucao_id),'[]'::jsonb)
  ) INTO v_old;

  UPDATE public.obras_execucoes SET
    periodo_inicio=p_periodo_inicio,periodo_fim=p_periodo_fim,
    data_execucao=p_data_execucao,observacao=NULLIF(btrim(p_observacao),'')
  WHERE id=p_execucao_id AND workspace_id=p_workspace_id AND obra_id=p_obra_id;

  DELETE FROM public.obras_execucoes_linhas WHERE execucao_id=p_execucao_id;
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_linhas)
  LOOP
    IF NULLIF(v_item->>'linha_orcamento_id','') IS NULL
       OR NULLIF(v_item->>'quantidade_reportada','') IS NULL THEN
      RAISE EXCEPTION 'Cada linha exige linha_orcamento_id e quantidade_reportada' USING ERRCODE = '22023';
    END IF;
    INSERT INTO public.obras_execucoes_linhas (
      execucao_id,workspace_id,obra_id,linha_orcamento_id,quantidade_reportada,
      unidade_snapshot,descricao_snapshot,observacao,created_by
    ) VALUES (
      p_execucao_id,p_workspace_id,p_obra_id,(v_item->>'linha_orcamento_id')::uuid,
      (v_item->>'quantidade_reportada')::numeric,'a validar','a validar',
      NULLIF(btrim(v_item->>'observacao'),''),v_actor
    );
    v_count := v_count + 1;
  END LOOP;

  SELECT jsonb_build_object(
    'periodo_inicio',p_periodo_inicio,'periodo_fim',p_periodo_fim,
    'data_execucao',p_data_execucao,'observacao',NULLIF(btrim(p_observacao),''),
    'linhas',COALESCE((SELECT jsonb_agg(jsonb_build_object(
      'linha_orcamento_id',l.linha_orcamento_id,'quantidade_reportada',l.quantidade_reportada,
      'observacao',l.observacao
    ) ORDER BY l.created_at,l.id) FROM public.obras_execucoes_linhas l WHERE l.execucao_id=p_execucao_id),'[]'::jsonb)
  ) INTO v_new;

  INSERT INTO public.obras_execucao_eventos (
    execucao_id,workspace_id,obra_id,tipo_evento,actor_id,dados_anteriores,dados_novos,resumo
  ) VALUES (
    p_execucao_id,p_workspace_id,p_obra_id,'rascunho_editado',v_actor,v_old,v_new,
    'Rascunho da execução editado; versão anterior preservada no histórico'
  );
  RETURN p_execucao_id;
END;
$function$;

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
    SELECT 1 FROM public.obras_orcamento_aprovadores a
    WHERE a.workspace_id=p_workspace_id AND a.obra_id=p_obra_id AND a.user_id=v_actor
  ) THEN
    RAISE EXCEPTION 'Só o aprovador designado da obra pode decidir' USING ERRCODE = '42501';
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

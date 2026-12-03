-- Draft-only editing for physical measurements and reported execution.
-- Original submissions/decisions remain immutable; every draft edit appends a snapshot event.
ALTER TABLE public.obras_medicao_eventos
  DROP CONSTRAINT IF EXISTS obras_medicao_eventos_tipo_evento_check;
ALTER TABLE public.obras_medicao_eventos
  ADD CONSTRAINT obras_medicao_eventos_tipo_evento_check CHECK (tipo_evento IN (
    'criada','submetida','aprovada','rejeitada','cancelada',
    'linha_adicionada','linha_alterada','linha_removida','rascunho_editado'
  ));
ALTER TABLE public.obras_execucao_eventos
  DROP CONSTRAINT IF EXISTS obras_execucao_eventos_tipo_evento_check;
ALTER TABLE public.obras_execucao_eventos
  ADD CONSTRAINT obras_execucao_eventos_tipo_evento_check CHECK (tipo_evento IN (
    'criada','submetida','confirmada','rejeitada','cancelada',
    'linha_adicionada','linha_alterada','linha_removida','rascunho_editado'
  ));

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
  v_profile text;
  v_item jsonb;
  v_ref jsonb;
  v_old jsonb;
  v_new jsonb;
  v_count integer := 0;
BEGIN
  IF v_actor IS NULL OR NOT private.obras_can_write(p_workspace_id) THEN
    RAISE EXCEPTION 'Autenticação e permissão de escrita na obra são obrigatórias' USING ERRCODE = '42501';
  END IF;
  SELECT p.perfil INTO v_profile FROM public.obras_perfis_profissionais p
  WHERE p.workspace_id=p_workspace_id AND p.obra_id=p_obra_id AND p.user_id=v_actor;
  IF v_profile IS DISTINCT FROM 'empreiteiro' THEN
    RAISE EXCEPTION 'Só o Empreiteiro designado pode editar medições' USING ERRCODE = '42501';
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
  v_profile text;
  v_item jsonb;
  v_old jsonb;
  v_new jsonb;
  v_count integer := 0;
BEGIN
  IF v_actor IS NULL OR NOT private.obras_can_write(p_workspace_id) THEN
    RAISE EXCEPTION 'Autenticação e permissão de escrita na obra são obrigatórias' USING ERRCODE = '42501';
  END IF;
  SELECT p.perfil INTO v_profile FROM public.obras_perfis_profissionais p
  WHERE p.workspace_id=p_workspace_id AND p.obra_id=p_obra_id AND p.user_id=v_actor;
  IF v_profile IS DISTINCT FROM 'empreiteiro' THEN
    RAISE EXCEPTION 'Só o Empreiteiro designado pode editar execução reportada' USING ERRCODE = '42501';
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

REVOKE ALL ON FUNCTION private.works_update_measurement_draft(uuid,uuid,uuid,date,date,date,text,jsonb,jsonb) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.works_update_execution_draft(uuid,uuid,uuid,date,date,date,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.works_update_measurement_draft(uuid,uuid,uuid,date,date,date,text,jsonb,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION private.works_update_execution_draft(uuid,uuid,uuid,date,date,date,text,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.works_update_measurement_draft(
  p_workspace_id uuid,p_obra_id uuid,p_medicao_id uuid,
  p_periodo_inicio date,p_periodo_fim date,p_data_medicao date,
  p_observacao text,p_linhas jsonb,p_referencias jsonb
) RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path=''
AS $function$ SELECT private.works_update_measurement_draft(
  p_workspace_id,p_obra_id,p_medicao_id,p_periodo_inicio,p_periodo_fim,
  p_data_medicao,p_observacao,p_linhas,p_referencias
); $function$;

CREATE OR REPLACE FUNCTION public.works_update_execution_draft(
  p_workspace_id uuid,p_obra_id uuid,p_execucao_id uuid,
  p_periodo_inicio date,p_periodo_fim date,p_data_execucao date,
  p_observacao text,p_linhas jsonb
) RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path=''
AS $function$ SELECT private.works_update_execution_draft(
  p_workspace_id,p_obra_id,p_execucao_id,p_periodo_inicio,p_periodo_fim,
  p_data_execucao,p_observacao,p_linhas
); $function$;

REVOKE ALL ON FUNCTION public.works_update_measurement_draft(uuid,uuid,uuid,date,date,date,text,jsonb,jsonb) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.works_update_execution_draft(uuid,uuid,uuid,date,date,date,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.works_update_measurement_draft(uuid,uuid,uuid,date,date,date,text,jsonb,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.works_update_execution_draft(uuid,uuid,uuid,date,date,date,text,jsonb) TO authenticated;

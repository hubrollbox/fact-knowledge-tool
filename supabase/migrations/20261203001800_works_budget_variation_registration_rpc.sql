-- FKT Works #139: register a contractual variation against an approved
-- contract version and attach its documentary evidence atomically.
-- Approval state is intentionally NOT copied: it remains derived from the
-- linked budget version's existing approval workflow.

ALTER TABLE public.obras_orcamento_eventos
  DROP CONSTRAINT IF EXISTS obras_orcamento_eventos_tipo_evento_check;
ALTER TABLE public.obras_orcamento_eventos
  ADD CONSTRAINT obras_orcamento_eventos_tipo_evento_check CHECK (tipo_evento IN (
    'criado','linha_adicionada','linha_alterada','linha_removida',
    'submetido','aprovado','rejeitado','alteracao_material',
    'alteracao_nao_material','importado','nova_versao','variacao_registada'
  ));

CREATE OR REPLACE FUNCTION private.works_register_budget_variation(
  p_workspace_id uuid,
  p_obra_id uuid,
  p_versao_contratual_base_id uuid,
  p_orcamento_id uuid,
  p_versao_orcamento_id uuid,
  p_justificacao text,
  p_documento_versao_ids uuid[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_budget_type text;
  v_budget_current_version_id uuid;
  v_base_budget_id uuid;
  v_variation_id uuid;
  v_document_id uuid;
  v_evidence_count integer;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória' USING ERRCODE = '42501';
  END IF;
  IF p_workspace_id IS NULL OR p_obra_id IS NULL
     OR NOT private.obras_can_write(p_workspace_id) THEN
    RAISE EXCEPTION 'Sem permissão para registar esta variação' USING ERRCODE = '42501';
  END IF;
  IF p_justificacao IS NULL OR length(btrim(p_justificacao)) NOT BETWEEN 1 AND 4000 THEN
    RAISE EXCEPTION 'A justificação é obrigatória e não pode exceder 4000 caracteres' USING ERRCODE = '22023';
  END IF;
  IF p_documento_versao_ids IS NULL
     OR cardinality(p_documento_versao_ids) = 0
     OR array_position(p_documento_versao_ids, NULL) IS NOT NULL THEN
    RAISE EXCEPTION 'Associe pelo menos um documento de evidência válido' USING ERRCODE = '22023';
  END IF;

  SELECT b.tipo, b.current_version_id
    INTO v_budget_type, v_budget_current_version_id
  FROM public.obras_orcamentos b
  WHERE b.id = p_orcamento_id
    AND b.workspace_id = p_workspace_id
    AND b.obra_id = p_obra_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Orçamento não encontrado nesta obra' USING ERRCODE = 'P0002';
  END IF;
  IF v_budget_type NOT IN ('trabalhos_adicionais', 'trabalhos_a_menos') THEN
    RAISE EXCEPTION 'Só orçamentos de trabalhos adicionais ou a menos podem ser registados como variação' USING ERRCODE = '23514';
  END IF;
  IF v_budget_current_version_id IS DISTINCT FROM p_versao_orcamento_id THEN
    RAISE EXCEPTION 'A variação tem de apontar para a versão actual do orçamento' USING ERRCODE = '23514';
  END IF;

  SELECT base.id
    INTO v_base_budget_id
  FROM public.obras_orcamento_versoes v
  JOIN public.obras_orcamentos base
    ON base.id = v.orcamento_id
   AND base.workspace_id = v.workspace_id
   AND base.obra_id = v.obra_id
  WHERE v.id = p_versao_contratual_base_id
    AND v.workspace_id = p_workspace_id
    AND v.obra_id = p_obra_id
    AND v.estado = 'aprovado'
    AND v.orcamento_id <> p_orcamento_id
    AND base.tipo IN ('inicial', 'revisao')
    AND base.approved_version_id = v.id
  FOR SHARE OF base, v;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Indique a versão contratual actualmente aprovada da obra' USING ERRCODE = '23514';
  END IF;

  PERFORM 1
  FROM public.obras_orcamento_versoes v
  WHERE v.id = p_versao_orcamento_id
    AND v.orcamento_id = p_orcamento_id
    AND v.workspace_id = p_workspace_id
    AND v.obra_id = p_obra_id
    AND v.estado = 'rascunho'
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'A variação só pode ser associada à versão actual em rascunho' USING ERRCODE = '23514';
  END IF;

  SELECT count(DISTINCT d.id)
    INTO v_evidence_count
  FROM unnest(p_documento_versao_ids) AS requested(id)
  JOIN public.obras_documento_versoes d
    ON d.id = requested.id
   AND d.workspace_id = p_workspace_id
   AND d.obra_id = p_obra_id;
  IF v_evidence_count <> cardinality(p_documento_versao_ids) THEN
    RAISE EXCEPTION 'Todos os documentos de evidência têm de pertencer à mesma obra e workspace, sem duplicados' USING ERRCODE = '23514';
  END IF;

  INSERT INTO public.obras_orcamento_variacoes (
    workspace_id, obra_id, tipo_variacao, versao_contratual_base_id,
    orcamento_id, versao_orcamento_id, justificacao, created_by
  ) VALUES (
    p_workspace_id, p_obra_id, v_budget_type, p_versao_contratual_base_id,
    p_orcamento_id, p_versao_orcamento_id, btrim(p_justificacao), v_actor
  )
  RETURNING id INTO v_variation_id;

  FOREACH v_document_id IN ARRAY p_documento_versao_ids
  LOOP
    INSERT INTO public.obras_orcamento_variacao_documentos (
      variacao_id, workspace_id, obra_id, documento_versao_id, created_by
    ) VALUES (
      v_variation_id, p_workspace_id, p_obra_id, v_document_id, v_actor
    );
  END LOOP;

  INSERT INTO public.obras_orcamento_eventos (
    orcamento_id, versao_id, workspace_id, obra_id,
    tipo_evento, actor_id, dados_novos, resumo
  ) VALUES (
    p_orcamento_id, p_versao_orcamento_id, p_workspace_id, p_obra_id,
    'variacao_registada', v_actor,
    jsonb_build_object(
      'variacao_id', v_variation_id,
      'tipo_variacao', v_budget_type,
      'versao_contratual_base_id', p_versao_contratual_base_id,
      'documentos_evidencia', p_documento_versao_ids
    ),
    'Variação contratual registada com justificação e evidência documental'
  );

  RETURN v_variation_id;
END;
$function$;

REVOKE ALL ON FUNCTION private.works_register_budget_variation(
  uuid, uuid, uuid, uuid, uuid, text, uuid[]
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.works_register_budget_variation(
  uuid, uuid, uuid, uuid, uuid, text, uuid[]
) TO authenticated;

CREATE OR REPLACE FUNCTION public.works_register_budget_variation(
  p_workspace_id uuid,
  p_obra_id uuid,
  p_versao_contratual_base_id uuid,
  p_orcamento_id uuid,
  p_versao_orcamento_id uuid,
  p_justificacao text,
  p_documento_versao_ids uuid[]
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.works_register_budget_variation(
    p_workspace_id, p_obra_id, p_versao_contratual_base_id,
    p_orcamento_id, p_versao_orcamento_id, p_justificacao,
    p_documento_versao_ids
  );
$function$;

REVOKE ALL ON FUNCTION public.works_register_budget_variation(
  uuid, uuid, uuid, uuid, uuid, text, uuid[]
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.works_register_budget_variation(
  uuid, uuid, uuid, uuid, uuid, text, uuid[]
) TO authenticated;

COMMENT ON FUNCTION public.works_register_budget_variation(
  uuid, uuid, uuid, uuid, uuid, text, uuid[]
) IS 'Regista atomicamente uma variação de trabalhos adicionais/a menos ligada à versão contratual aprovada, à versão actual em rascunho e a evidência documental da mesma obra. A aprovação deriva do workflow de orçamento existente.';

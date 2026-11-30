-- FKT Works: transactional submission and approval decisions.
-- Source migration only. Apply through the normal local migration/test workflow;
-- do not apply directly to the production database from this task.

CREATE OR REPLACE FUNCTION private.works_submit_budget(
  p_workspace_id uuid,
  p_obra_id uuid,
  p_orcamento_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_approver uuid;
  v_version_id uuid;
  v_version_state text;
  v_approval_id uuid;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória' USING ERRCODE = '42501';
  END IF;
  IF NOT private.obras_can_write(p_workspace_id) THEN
    RAISE EXCEPTION 'Sem permissão para submeter este orçamento' USING ERRCODE = '42501';
  END IF;

  SELECT a.user_id INTO v_approver
  FROM public.obras_orcamento_aprovadores a
  WHERE a.obra_id = p_obra_id AND a.workspace_id = p_workspace_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'A obra não tem um aprovador designado' USING ERRCODE = '23514';
  END IF;

  PERFORM 1
  FROM public.obras_orcamentos b
  WHERE b.id = p_orcamento_id
    AND b.workspace_id = p_workspace_id
    AND b.obra_id = p_obra_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Orçamento não encontrado nesta obra' USING ERRCODE = 'P0002';
  END IF;

  SELECT b.current_version_id INTO v_version_id
  FROM public.obras_orcamentos b
  WHERE b.id = p_orcamento_id
    AND b.workspace_id = p_workspace_id
    AND b.obra_id = p_obra_id;

  IF v_version_id IS NULL THEN
    RAISE EXCEPTION 'O orçamento não tem uma versão actual' USING ERRCODE = '23514';
  END IF;

  SELECT v.estado INTO v_version_state
  FROM public.obras_orcamento_versoes v
  WHERE v.id = v_version_id
    AND v.orcamento_id = p_orcamento_id
    AND v.workspace_id = p_workspace_id
    AND v.obra_id = p_obra_id
  FOR UPDATE;
  IF NOT FOUND OR v_version_state <> 'rascunho' THEN
    RAISE EXCEPTION 'Só é possível submeter uma versão em rascunho' USING ERRCODE = '23514';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.obras_orcamento_aprovacoes a
    WHERE a.orcamento_id = p_orcamento_id
      AND a.versao_id = v_version_id
      AND a.workspace_id = p_workspace_id
      AND a.obra_id = p_obra_id
      AND a.estado = 'pendente'
  ) THEN
    RAISE EXCEPTION 'Esta versão já tem uma aprovação pendente' USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.obras_orcamento_aprovacoes (
    orcamento_id, versao_id, workspace_id, obra_id, estado, created_by
  ) VALUES (
    p_orcamento_id, v_version_id, p_workspace_id, p_obra_id, 'pendente', v_actor
  ) RETURNING id INTO v_approval_id;

  UPDATE public.obras_orcamento_versoes
  SET estado = 'pendente_aprovacao',
      submitted_at = clock_timestamp()
  WHERE id = v_version_id
    AND orcamento_id = p_orcamento_id
    AND workspace_id = p_workspace_id
    AND obra_id = p_obra_id;

  INSERT INTO public.obras_orcamento_eventos (
    orcamento_id, versao_id, workspace_id, obra_id,
    tipo_evento, actor_id, dados_anteriores, dados_novos, resumo
  ) VALUES (
    p_orcamento_id, v_version_id, p_workspace_id, p_obra_id,
    'submetido', v_actor,
    jsonb_build_object('estado', 'rascunho'),
    jsonb_build_object('estado', 'pendente_aprovacao', 'aprovacao_id', v_approval_id, 'aprovador_id', v_approver),
    'Orçamento submetido para aprovação'
  );

  RETURN v_approval_id;
END;
$function$;

REVOKE ALL ON FUNCTION private.works_submit_budget(uuid, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.works_submit_budget(uuid, uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.works_submit_budget(
  p_workspace_id uuid,
  p_obra_id uuid,
  p_orcamento_id uuid
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.works_submit_budget(p_workspace_id, p_obra_id, p_orcamento_id);
$function$;

REVOKE ALL ON FUNCTION public.works_submit_budget(uuid, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.works_submit_budget(uuid, uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION private.works_decide_budget(
  p_workspace_id uuid,
  p_obra_id uuid,
  p_orcamento_id uuid,
  p_decisao text,
  p_observacao text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_approver uuid;
  v_approval_id uuid;
  v_version_id uuid;
  v_version_state text;
  v_new_state text;
  v_observation text := NULLIF(btrim(p_observacao), '');
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória' USING ERRCODE = '42501';
  END IF;
  IF p_decisao IS NULL OR p_decisao NOT IN ('aprovado', 'rejeitado') THEN
    RAISE EXCEPTION 'Decisão inválida; indique aprovado ou rejeitado' USING ERRCODE = '22023';
  END IF;
  IF NOT private.obras_can_write(p_workspace_id) THEN
    RAISE EXCEPTION 'Sem permissão para decidir este orçamento' USING ERRCODE = '42501';
  END IF;

  SELECT a.user_id INTO v_approver
  FROM public.obras_orcamento_aprovadores a
  WHERE a.obra_id = p_obra_id AND a.workspace_id = p_workspace_id;
  IF NOT FOUND OR v_approver <> v_actor THEN
    RAISE EXCEPTION 'Apenas o aprovador designado pode decidir este orçamento' USING ERRCODE = '42501';
  END IF;

  PERFORM 1
  FROM public.obras_orcamentos b
  WHERE b.id = p_orcamento_id
    AND b.workspace_id = p_workspace_id
    AND b.obra_id = p_obra_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Orçamento não encontrado nesta obra' USING ERRCODE = 'P0002';
  END IF;

  SELECT a.id, a.versao_id INTO v_approval_id, v_version_id
  FROM public.obras_orcamento_aprovacoes a
  WHERE a.orcamento_id = p_orcamento_id
    AND a.workspace_id = p_workspace_id
    AND a.obra_id = p_obra_id
    AND a.estado = 'pendente'
  ORDER BY a.created_at DESC
  LIMIT 1
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Não existe aprovação pendente para este orçamento' USING ERRCODE = 'P0002';
  END IF;

  SELECT v.estado INTO v_version_state
  FROM public.obras_orcamento_versoes v
  WHERE v.id = v_version_id
    AND v.orcamento_id = p_orcamento_id
    AND v.workspace_id = p_workspace_id
    AND v.obra_id = p_obra_id
  FOR UPDATE;
  IF NOT FOUND OR v_version_state <> 'pendente_aprovacao' THEN
    RAISE EXCEPTION 'A versão já não está pendente de aprovação' USING ERRCODE = '23514';
  END IF;

  v_new_state := p_decisao;

  UPDATE public.obras_orcamento_aprovacoes
  SET estado = p_decisao,
      decidido_por = v_actor,
      decidido_em = clock_timestamp(),
      observacao = v_observation
  WHERE id = v_approval_id
    AND estado = 'pendente';

  UPDATE public.obras_orcamento_versoes
  SET estado = v_new_state
  WHERE id = v_version_id
    AND orcamento_id = p_orcamento_id
    AND workspace_id = p_workspace_id
    AND obra_id = p_obra_id;

  IF p_decisao = 'aprovado' THEN
    UPDATE public.obras_orcamentos
    SET approved_version_id = v_version_id,
        updated_at = clock_timestamp()
    WHERE id = p_orcamento_id
      AND workspace_id = p_workspace_id
      AND obra_id = p_obra_id;
  END IF;

  INSERT INTO public.obras_orcamento_eventos (
    orcamento_id, versao_id, workspace_id, obra_id,
    tipo_evento, actor_id, dados_anteriores, dados_novos, resumo
  ) VALUES (
    p_orcamento_id, v_version_id, p_workspace_id, p_obra_id,
    p_decisao, v_actor,
    jsonb_build_object('estado', 'pendente_aprovacao'),
    jsonb_build_object('estado', v_new_state, 'aprovacao_id', v_approval_id, 'observacao', v_observation),
    CASE WHEN p_decisao = 'aprovado'
      THEN 'Orçamento aprovado'
      ELSE 'Orçamento rejeitado'
    END
  );

  RETURN v_approval_id;
END;
$function$;

REVOKE ALL ON FUNCTION private.works_decide_budget(uuid, uuid, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.works_decide_budget(uuid, uuid, uuid, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.works_decide_budget(
  p_workspace_id uuid,
  p_obra_id uuid,
  p_orcamento_id uuid,
  p_decisao text,
  p_observacao text DEFAULT NULL
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.works_decide_budget(
    p_workspace_id, p_obra_id, p_orcamento_id, p_decisao, p_observacao
  );
$function$;

REVOKE ALL ON FUNCTION public.works_decide_budget(uuid, uuid, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.works_decide_budget(uuid, uuid, uuid, text, text) TO authenticated;

COMMENT ON FUNCTION public.works_submit_budget(uuid, uuid, uuid)
IS 'Submete a versão actual de um orçamento em rascunho para aprovação, cria aprovação pendente e evento de auditoria atomicamente.';

COMMENT ON FUNCTION public.works_decide_budget(uuid, uuid, uuid, text, text)
IS 'Permite ao aprovador designado aprovar ou rejeitar uma versão pendente, actualizando estado e histórico atomicamente.';

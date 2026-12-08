-- An assigned approver cannot submit the budget either; submission and decision
-- are distinct responsibilities even when the submitter did not edit the content.
CREATE OR REPLACE FUNCTION private.works_submit_budget(
  p_workspace_id uuid, p_obra_id uuid, p_orcamento_id uuid
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_approver uuid;
  v_budget_created_by uuid;
  v_version_id uuid;
  v_version_created_by uuid;
  v_version_state text;
  v_approval_id uuid;
BEGIN
  IF v_actor IS NULL THEN RAISE EXCEPTION 'Autenticação obrigatória' USING ERRCODE = '42501'; END IF;
  IF NOT private.obras_can_write(p_workspace_id) THEN RAISE EXCEPTION 'Sem permissão para submeter este orçamento' USING ERRCODE = '42501'; END IF;
  SELECT a.user_id INTO v_approver FROM public.obras_orcamento_aprovadores a WHERE a.obra_id=p_obra_id AND a.workspace_id=p_workspace_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'A obra não tem um aprovador designado' USING ERRCODE = '23514'; END IF;
  SELECT b.created_by,b.current_version_id INTO v_budget_created_by,v_version_id
  FROM public.obras_orcamentos b WHERE b.id=p_orcamento_id AND b.workspace_id=p_workspace_id AND b.obra_id=p_obra_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Orçamento não encontrado nesta obra' USING ERRCODE = 'P0002'; END IF;
  IF v_version_id IS NULL THEN RAISE EXCEPTION 'O orçamento não tem uma versão actual' USING ERRCODE = '23514'; END IF;
  SELECT v.estado,v.created_by INTO v_version_state,v_version_created_by
  FROM public.obras_orcamento_versoes v WHERE v.id=v_version_id AND v.orcamento_id=p_orcamento_id AND v.workspace_id=p_workspace_id AND v.obra_id=p_obra_id FOR UPDATE;
  IF NOT FOUND OR v_version_state <> 'rascunho' THEN RAISE EXCEPTION 'Só é possível submeter uma versão em rascunho' USING ERRCODE = '23514'; END IF;
  IF v_approver = v_actor OR v_approver=v_budget_created_by OR v_approver=v_version_created_by OR EXISTS (
    SELECT 1 FROM public.obras_orcamento_eventos e
    WHERE e.orcamento_id=p_orcamento_id AND e.versao_id=v_version_id AND e.workspace_id=p_workspace_id AND e.obra_id=p_obra_id
      AND e.actor_id=v_approver AND e.tipo_evento IN ('criado','linha_alterada','nova_versao','alteracao_material','alteracao_nao_material')
  ) THEN RAISE EXCEPTION 'O aprovador não pode submeter, criar ou editar esta versão' USING ERRCODE = '42501'; END IF;
  IF EXISTS (SELECT 1 FROM public.obras_orcamento_aprovacoes a WHERE a.orcamento_id=p_orcamento_id AND a.versao_id=v_version_id AND a.workspace_id=p_workspace_id AND a.obra_id=p_obra_id AND a.estado='pendente') THEN
    RAISE EXCEPTION 'Esta versão já tem uma aprovação pendente' USING ERRCODE = '23505';
  END IF;
  INSERT INTO public.obras_orcamento_aprovacoes (orcamento_id,versao_id,workspace_id,obra_id,estado,created_by)
  VALUES (p_orcamento_id,v_version_id,p_workspace_id,p_obra_id,'pendente',v_actor) RETURNING id INTO v_approval_id;
  UPDATE public.obras_orcamento_versoes SET estado='pendente_aprovacao',submitted_at=clock_timestamp()
  WHERE id=v_version_id AND orcamento_id=p_orcamento_id AND workspace_id=p_workspace_id AND obra_id=p_obra_id;
  INSERT INTO public.obras_orcamento_eventos (orcamento_id,versao_id,workspace_id,obra_id,tipo_evento,actor_id,dados_anteriores,dados_novos,resumo)
  VALUES (p_orcamento_id,v_version_id,p_workspace_id,p_obra_id,'submetido',v_actor,jsonb_build_object('estado','rascunho'),
    jsonb_build_object('estado','pendente_aprovacao','aprovacao_id',v_approval_id,'aprovador_id',v_approver),'Orçamento submetido para aprovação');
  RETURN v_approval_id;
END;
$function$;

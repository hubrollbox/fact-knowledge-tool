BEGIN;
CREATE OR REPLACE FUNCTION public.fkt_vault_can_upload_works_photo(
  _action_id uuid,
  _visita_id uuid,
  _ocorrencia_id uuid
) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_workspace_id uuid;
  v_obra_id uuid;
  v_actor_id uuid := (SELECT auth.uid());
BEGIN
  IF v_actor_id IS NULL OR ((_visita_id IS NULL) = (_ocorrencia_id IS NULL)) THEN
    RETURN false;
  END IF;
  IF _action_id IS NOT NULL THEN
    SELECT a.workspace_id,a.obra_id INTO v_workspace_id,v_obra_id
    FROM public.obras_acoes a
    JOIN public.obras_acessos_campo ac
      ON ac.workspace_id=a.workspace_id AND ac.user_id=v_actor_id
     AND ac.estado='active' AND (ac.valid_until IS NULL OR ac.valid_until>now())
    WHERE a.id=_action_id AND a.responsavel_user_id=v_actor_id
      AND a.estado IN ('pendente','em_curso')
      AND private.workspace_module_is_active(a.workspace_id,'obras');
    IF NOT FOUND THEN RETURN false; END IF;
    IF (_visita_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.obras_acoes_registos ar
      WHERE ar.acao_id=_action_id AND ar.visita_id=_visita_id
        AND ar.workspace_id=v_workspace_id AND ar.obra_id=v_obra_id
    )) OR (_ocorrencia_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.obras_acoes_registos ar
      WHERE ar.acao_id=_action_id AND ar.ocorrencia_id=_ocorrencia_id
        AND ar.workspace_id=v_workspace_id AND ar.obra_id=v_obra_id
    )) THEN RETURN false; END IF;
  ELSE
    SELECT x.workspace_id,x.obra_id INTO v_workspace_id,v_obra_id
    FROM (
      SELECT v.workspace_id,v.obra_id FROM public.obras_visitas v WHERE v.id=_visita_id
      UNION ALL
      SELECT o.workspace_id,o.obra_id FROM public.obras_ocorrencias o WHERE o.id=_ocorrencia_id
    ) x LIMIT 1;
    IF v_workspace_id IS NULL OR NOT (
      EXISTS (SELECT 1 FROM public.workspaces w WHERE w.id=v_workspace_id AND w.user_id=v_actor_id)
      OR EXISTS (SELECT 1 FROM public.workspace_members wm
        WHERE wm.workspace_id=v_workspace_id AND wm.user_id=v_actor_id AND wm.role IN ('editor','admin'))
      OR EXISTS (SELECT 1 FROM public.fkt_global_admins ga WHERE ga.user_id=v_actor_id)
    ) OR NOT private.workspace_module_is_active(v_workspace_id,'obras') THEN
      RETURN false;
    END IF;
  END IF;
  RETURN EXISTS (SELECT 1 FROM public.obras_visitas v
    WHERE v.id=_visita_id AND v.workspace_id=v_workspace_id AND v.obra_id=v_obra_id)
    OR EXISTS (SELECT 1 FROM public.obras_ocorrencias o
    WHERE o.id=_ocorrencia_id AND o.workspace_id=v_workspace_id AND o.obra_id=v_obra_id);
END;
$function$;
REVOKE ALL ON FUNCTION public.fkt_vault_can_upload_works_photo(uuid,uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fkt_vault_can_upload_works_photo(uuid,uuid,uuid) TO authenticated;
COMMENT ON FUNCTION public.fkt_vault_can_upload_works_photo(uuid,uuid,uuid) IS
 'Preflight de permissões Campo/Escritório e associação à visita/ocorrência antes da escrita na quarentena; registo e finalização revalidam.';
COMMIT;
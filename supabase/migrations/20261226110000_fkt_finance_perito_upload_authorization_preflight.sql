BEGIN;
CREATE OR REPLACE FUNCTION public.fkt_vault_can_upload_finance_document(_workspace_id uuid,_record_type text,_record_id uuid)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  IF (SELECT auth.uid()) IS NULL OR _workspace_id IS NULL OR _record_id IS NULL
    OR _record_type NOT IN ('item','transaction') THEN RETURN false; END IF;
  RETURN private.finance_has_capability(_workspace_id,'manage_documents')
    AND CASE _record_type
      WHEN 'item' THEN EXISTS (SELECT 1 FROM public.finance_items WHERE id=_record_id AND workspace_id=_workspace_id)
      WHEN 'transaction' THEN EXISTS (SELECT 1 FROM public.finance_transactions WHERE id=_record_id AND workspace_id=_workspace_id)
      ELSE false END;
END;
$function$;
REVOKE ALL ON FUNCTION public.fkt_vault_can_upload_finance_document(uuid,text,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_vault_can_upload_finance_document(uuid,text,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.fkt_vault_can_upload_perito_evidence(_workspace_id uuid,_observation_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND (private.workspace_can_write(_workspace_id)
      OR private.perito_user_can_read_observation(_observation_id,_workspace_id))
    AND EXISTS (
      SELECT 1 FROM public.perito_observations o
      JOIN public.workspace_modules wm ON wm.workspace_id=o.workspace_id
        AND wm.module_slug='perito' AND wm.is_active=true
      WHERE o.id=_observation_id AND o.workspace_id=_workspace_id
    );
$function$;
REVOKE ALL ON FUNCTION public.fkt_vault_can_upload_perito_evidence(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_vault_can_upload_perito_evidence(uuid,uuid) TO authenticated;
COMMENT ON FUNCTION public.fkt_vault_can_upload_finance_document(uuid,text,uuid) IS
 'Preflight de permissões e associação do registo financeiro antes de escrever na quarentena; a RPC de registo revalida.';
COMMENT ON FUNCTION public.fkt_vault_can_upload_perito_evidence(uuid,uuid) IS
 'Preflight de permissões da observação e módulo activo antes de escrever na quarentena; a RPC de registo revalida.';
COMMIT;
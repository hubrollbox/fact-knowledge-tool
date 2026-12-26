BEGIN;
CREATE OR REPLACE FUNCTION public.fkt_vault_can_upload_works_document(
  _obra_id uuid,
  _existing_document_id uuid DEFAULT NULL
) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.obras o
      WHERE o.id=_obra_id
        AND private.obras_can_write(o.workspace_id)
        AND private.workspace_module_is_active(o.workspace_id,'obras')
        AND (_existing_document_id IS NULL OR EXISTS (
          SELECT 1 FROM public.obras_documentos d
          WHERE d.id=_existing_document_id
            AND d.workspace_id=o.workspace_id
            AND d.obra_id=o.id
        ))
    );
$function$;
REVOKE ALL ON FUNCTION public.fkt_vault_can_upload_works_document(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fkt_vault_can_upload_works_document(uuid,uuid) TO authenticated;
COMMENT ON FUNCTION public.fkt_vault_can_upload_works_document(uuid,uuid) IS
 'Preflight de autorização Works antes da escrita na quarentena; a RPC de registo e a finalização revalidam.';
COMMIT;
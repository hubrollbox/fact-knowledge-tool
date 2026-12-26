BEGIN;

CREATE OR REPLACE FUNCTION public.fkt_vault_can_upload_lex_document(
  _workspace_id uuid,
  _process_id uuid
) RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND private.workspace_can_write(_workspace_id)
    AND private.workspace_module_is_active(_workspace_id, 'juridico')
    AND EXISTS (
      SELECT 1
      FROM public.juridico_processos p
      WHERE p.id = _process_id
        AND p.workspace_id = _workspace_id
    );
$function$;

REVOKE ALL ON FUNCTION public.fkt_vault_can_upload_lex_document(uuid, uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_vault_can_upload_lex_document(uuid, uuid)
  TO authenticated;

COMMENT ON FUNCTION public.fkt_vault_can_upload_lex_document(uuid, uuid) IS
  'Preflight de autorização antes de qualquer escrita em quarentena; a RPC de registo volta a validar todas as condições.';

COMMIT;

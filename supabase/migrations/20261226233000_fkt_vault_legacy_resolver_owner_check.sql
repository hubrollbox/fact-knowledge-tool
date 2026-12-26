BEGIN;
CREATE OR REPLACE FUNCTION public.fkt_vault_resolve_owner_download(
 _actor_id uuid,_workspace_id uuid,_document_id uuid,_version_id uuid
)
RETURNS TABLE(document_id uuid,version_id uuid,storage_bucket text,storage_path text,original_name text,detected_mime_type text,byte_size bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
 IF _actor_id IS NULL OR _workspace_id IS NULL OR _document_id IS NULL OR _version_id IS NULL
  OR NOT private.fkt_vault_actor_is_workspace_owner(_workspace_id,_actor_id) THEN
  RAISE EXCEPTION 'Acesso documental não autorizado' USING ERRCODE='42501';
 END IF;
 RETURN QUERY
 SELECT d.id,v.id,v.storage_bucket,v.storage_path,v.original_name,v.detected_mime_type,v.byte_size
 FROM private.fkt_documents d
 JOIN private.fkt_document_versions v ON v.document_id=d.id AND v.workspace_id=d.workspace_id
 WHERE d.id=_document_id AND d.workspace_id=_workspace_id AND d.archived_at IS NULL
  AND v.id=_version_id AND v.security_status='clean'
  AND v.storage_bucket<>'fkt-vault-quarantine'
  AND EXISTS(SELECT 1 FROM storage.buckets b WHERE b.id=v.storage_bucket AND b.public IS FALSE);
 IF NOT FOUND THEN RAISE EXCEPTION 'Documento indisponível' USING ERRCODE='P0002'; END IF;
END;
$function$;
REVOKE ALL ON FUNCTION public.fkt_vault_resolve_owner_download(uuid,uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_vault_resolve_owner_download(uuid,uuid,uuid,uuid) TO service_role;
COMMIT;
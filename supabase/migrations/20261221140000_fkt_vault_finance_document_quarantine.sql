BEGIN;

REVOKE ALL ON FUNCTION public.fkt_finance_register_document(uuid,text,uuid,text,text,text,bigint,text)
  FROM PUBLIC, anon, authenticated;

CREATE TABLE private.fkt_finance_document_uploads (
  version_id uuid PRIMARY KEY REFERENCES private.fkt_document_versions(id) ON DELETE RESTRICT,
  document_id uuid NOT NULL UNIQUE,
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  record_type text NOT NULL CHECK (record_type IN ('item','transaction')),
  record_id uuid NOT NULL,
  original_name text NOT NULL,
  media_type text NOT NULL,
  file_size bigint NOT NULL,
  checksum_sha256 text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE private.fkt_finance_document_uploads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.fkt_finance_document_uploads FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.fkt_vault_register_finance_document_quarantine_upload(
  _actor_id uuid, _document_id uuid, _version_id uuid, _workspace_id uuid,
  _record_type text, _record_id uuid, _storage_path text, _original_name text,
  _media_type text, _file_size bigint, _checksum_sha256 text
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  IF _actor_id IS NULL OR _document_id IS NULL OR _version_id IS NULL OR _workspace_id IS NULL
    OR _record_id IS NULL OR _record_type NOT IN ('item','transaction')
    OR _original_name IS NULL OR char_length(btrim(_original_name)) NOT BETWEEN 1 AND 180
    OR _media_type NOT IN ('application/pdf','image/jpeg','image/png','image/webp')
    OR _file_size NOT BETWEEN 1 AND 10485760
    OR _checksum_sha256 IS NULL OR _checksum_sha256 !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Metadados de documento financeiro inválidos' USING ERRCODE='22023';
  END IF;
  PERFORM set_config('request.jwt.claim.sub',_actor_id::text,true);
  IF NOT private.finance_has_capability(_workspace_id,'manage_documents') THEN
    RAISE EXCEPTION 'Sem autorização para anexar documentos financeiros' USING ERRCODE='42501';
  END IF;
  IF (_record_type='item' AND NOT EXISTS (
      SELECT 1 FROM public.finance_items WHERE id=_record_id AND workspace_id=_workspace_id
    )) OR (_record_type='transaction' AND NOT EXISTS (
      SELECT 1 FROM public.finance_transactions WHERE id=_record_id AND workspace_id=_workspace_id
    )) THEN
    RAISE EXCEPTION 'Registo financeiro inexistente neste workspace' USING ERRCODE='23503';
  END IF;
  IF _storage_path IS DISTINCT FROM _workspace_id::text||'/'||
      _record_type||'/'||_record_id::text||'/'||_version_id::text
    OR NOT EXISTS (
      SELECT 1 FROM storage.objects o
      WHERE o.bucket_id='fkt-vault-quarantine' AND o.name=_storage_path
        AND (o.metadata->>'size')::bigint=_file_size
        AND lower(o.metadata->>'mimetype')=lower(_media_type)
    ) THEN
    RAISE EXCEPTION 'Objecto de quarentena inválido' USING ERRCODE='23514';
  END IF;
  INSERT INTO private.fkt_documents(id,workspace_id,title,category,description,source_module_slug,source_entity_type,source_entity_id,created_by)
  VALUES(_document_id,_workspace_id,btrim(_original_name),'finance','Documento financeiro em quarentena até à análise antimalware.','core','finance_'||_record_type,_record_id,_actor_id);
  INSERT INTO private.fkt_document_versions(id,document_id,workspace_id,version_number,storage_bucket,storage_path,
    original_name,detected_mime_type,byte_size,checksum_sha256,security_status,uploaded_by)
  VALUES(_version_id,_document_id,_workspace_id,1,'fkt-vault-quarantine',_storage_path,btrim(_original_name),
    lower(_media_type),_file_size,_checksum_sha256,'pending',_actor_id);
  INSERT INTO private.fkt_finance_document_uploads(version_id,document_id,actor_id,workspace_id,record_type,record_id,
    original_name,media_type,file_size,checksum_sha256)
  VALUES(_version_id,_document_id,_actor_id,_workspace_id,_record_type,_record_id,btrim(_original_name),lower(_media_type),_file_size,_checksum_sha256);
  INSERT INTO private.fkt_document_events(workspace_id,document_id,version_id,actor_id,event_type,event_data)
  VALUES(_workspace_id,_document_id,_version_id,_actor_id,'document_created',
    jsonb_build_object('source_module','core','record_type',_record_type,'record_id',_record_id));
  RETURN _document_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.fkt_vault_register_finance_document_quarantine_upload(uuid,uuid,uuid,uuid,text,uuid,text,text,text,bigint,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_vault_register_finance_document_quarantine_upload(uuid,uuid,uuid,uuid,text,uuid,text,text,text,bigint,text) TO service_role;

CREATE OR REPLACE FUNCTION public.fkt_vault_finish_finance_document_scan(
  _version_id uuid,_actor_id uuid,_status text,_scan_sha256 text,_detected_mime_type text,
  _engine text,_engine_version text,_signature_version text,_promoted_storage_path text
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE p private.fkt_finance_document_uploads%ROWTYPE;
BEGIN
  SELECT * INTO p FROM private.fkt_finance_document_uploads WHERE version_id=_version_id FOR UPDATE;
  IF NOT FOUND OR p.actor_id<>_actor_id THEN RAISE EXCEPTION 'Contexto financeiro inválido' USING ERRCODE='42501'; END IF;
  PERFORM set_config('request.jwt.claim.sub',p.actor_id::text,true);
  IF NOT private.finance_has_capability(p.workspace_id,'manage_documents')
    OR (_status='clean' AND (_promoted_storage_path IS NULL OR _promoted_storage_path <>
      (SELECT storage_path FROM private.fkt_document_versions WHERE id=_version_id)
      OR NOT EXISTS(SELECT 1 FROM storage.objects o JOIN private.fkt_document_versions v ON v.id=_version_id
        WHERE o.bucket_id='fkt-finance-documents' AND o.name=_promoted_storage_path
          AND (o.metadata->>'size')::bigint=v.byte_size AND lower(o.metadata->>'mimetype')=lower(_detected_mime_type)))) THEN
    RAISE EXCEPTION 'Autorização ou objecto promovido inválido' USING ERRCODE='42501';
  END IF;
  PERFORM public.fkt_vault_finish_document_scan(_version_id,_status,_scan_sha256,_detected_mime_type,
    _engine,_engine_version,_signature_version,'fkt-finance-documents',_promoted_storage_path);
  IF _status='clean' THEN
    INSERT INTO public.finance_documents(id,workspace_id,item_id,transaction_id,storage_path,original_name,
      media_type,file_size,checksum_sha256,uploaded_by)
    VALUES(p.document_id,p.workspace_id,CASE WHEN p.record_type='item' THEN p.record_id END,
      CASE WHEN p.record_type='transaction' THEN p.record_id END,_promoted_storage_path,p.original_name,
      p.media_type,p.file_size,p.checksum_sha256,p.actor_id);
    INSERT INTO private.fkt_document_events(workspace_id,document_id,version_id,actor_id,event_type,event_data)
    VALUES(p.workspace_id,p.document_id,_version_id,p.actor_id,'document_linked',
      jsonb_build_object('source_module','core','record_type',p.record_type,'record_id',p.record_id));
    RETURN p.document_id;
  END IF;
  RETURN NULL;
END;
$function$;
REVOKE ALL ON FUNCTION public.fkt_vault_finish_finance_document_scan(uuid,uuid,text,text,text,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_vault_finish_finance_document_scan(uuid,uuid,text,text,text,text,text,text,text) TO service_role;

DROP POLICY IF EXISTS fkt_finance_documents_upload ON storage.objects;
CREATE POLICY fkt_finance_documents_upload ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id='fkt-finance-documents' AND false);
DROP POLICY IF EXISTS finance_documents_insert ON public.finance_documents;
CREATE POLICY finance_documents_insert ON public.finance_documents
  FOR INSERT TO authenticated WITH CHECK (false);

COMMIT;

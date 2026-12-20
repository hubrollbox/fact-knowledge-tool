BEGIN;

CREATE TABLE private.fkt_lex_document_uploads (
  version_id uuid PRIMARY KEY REFERENCES private.fkt_document_versions(id) ON DELETE RESTRICT,
  document_id uuid NOT NULL UNIQUE,
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  process_id uuid NOT NULL REFERENCES public.juridico_processos(id) ON DELETE RESTRICT,
  nome text NOT NULL,
  categoria text NOT NULL,
  data_documento date,
  notas text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE private.fkt_lex_document_uploads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.fkt_lex_document_uploads FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.fkt_vault_register_lex_document_quarantine_upload(
  _actor_id uuid, _document_id uuid, _version_id uuid, _workspace_id uuid, _process_id uuid,
  _storage_path text, _original_name text, _nome text, _categoria text, _data_documento date,
  _notas text, _mime_type text, _byte_size bigint, _checksum_sha256 text
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE v_existing private.fkt_lex_document_uploads%ROWTYPE;
BEGIN
  IF _actor_id IS NULL OR _document_id IS NULL OR _version_id IS NULL OR _workspace_id IS NULL OR _process_id IS NULL
    OR _original_name IS NULL OR char_length(btrim(_original_name)) NOT BETWEEN 1 AND 255
    OR _nome IS NULL OR char_length(btrim(_nome)) NOT BETWEEN 1 AND 240
    OR _categoria NOT IN ('peticao','contestacao','replica','despacho','sentenca','acordao','correspondencia','prova','outro')
    OR _mime_type NOT IN ('application/pdf','image/jpeg','image/png')
    OR _byte_size NOT BETWEEN 1 AND 20971520
    OR _checksum_sha256 IS NULL OR _checksum_sha256 !~ '^[0-9a-f]{64}$'
    OR (_notas IS NOT NULL AND char_length(_notas)>10000) THEN
    RAISE EXCEPTION 'Metadados de documento Lex inválidos' USING ERRCODE='22023';
  END IF;
  PERFORM set_config('request.jwt.claim.sub',_actor_id::text,true);
  IF NOT private.workspace_can_write(_workspace_id)
     OR NOT private.workspace_module_is_active(_workspace_id,'juridico')
     OR NOT EXISTS (SELECT 1 FROM public.juridico_processos p WHERE p.id=_process_id AND p.workspace_id=_workspace_id) THEN
    RAISE EXCEPTION 'Sem autorização para anexar documento ao processo Lex' USING ERRCODE='42501';
  END IF;
  IF _storage_path IS NULL OR left(_storage_path,char_length(_actor_id::text||'/'||_workspace_id::text||'/'||_process_id::text||'/'))
      <> _actor_id::text||'/'||_workspace_id::text||'/'||_process_id::text||'/' OR position('..' in _storage_path)>0 THEN
    RAISE EXCEPTION 'Caminho de quarentena inválido' USING ERRCODE='22023';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id='fkt-vault-quarantine' AND o.name=_storage_path
      AND (o.metadata->>'size')::bigint=_byte_size AND lower(o.metadata->>'mimetype')=lower(_mime_type)) THEN
    RAISE EXCEPTION 'Objecto de quarentena não corresponde aos metadados' USING ERRCODE='23514';
  END IF;
  SELECT * INTO v_existing FROM private.fkt_lex_document_uploads WHERE version_id=_version_id FOR UPDATE;
  IF FOUND THEN
    IF v_existing.actor_id<>_actor_id OR v_existing.workspace_id<>_workspace_id OR v_existing.process_id<>_process_id THEN
      RAISE EXCEPTION 'Conflito de idempotência do documento' USING ERRCODE='23505';
    END IF;
    RETURN v_existing.document_id;
  END IF;
  INSERT INTO private.fkt_documents(id,workspace_id,title,category,description,source_module_slug,source_entity_type,source_entity_id,created_by)
  VALUES(_document_id,_workspace_id,btrim(_nome),_categoria,'Documento Lex em quarentena até à análise antimalware.','juridico','juridico_processos',_process_id,_actor_id);
  INSERT INTO private.fkt_document_versions(id,document_id,workspace_id,version_number,storage_bucket,storage_path,
    original_name,detected_mime_type,byte_size,checksum_sha256,security_status,uploaded_by)
  VALUES(_version_id,_document_id,_workspace_id,1,'fkt-vault-quarantine',_storage_path,btrim(_original_name),
    lower(_mime_type),_byte_size,_checksum_sha256,'pending',_actor_id);
  INSERT INTO private.fkt_lex_document_uploads(version_id,document_id,actor_id,workspace_id,process_id,nome,categoria,data_documento,notas)
  VALUES(_version_id,_document_id,_actor_id,_workspace_id,_process_id,btrim(_nome),_categoria,_data_documento,_notas);
  INSERT INTO private.fkt_document_events(workspace_id,document_id,version_id,actor_id,event_type,event_data)
  VALUES(_workspace_id,_document_id,_version_id,_actor_id,'document_created',jsonb_build_object('source_module','juridico','process_id',_process_id));
  RETURN _document_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.fkt_vault_register_lex_document_quarantine_upload(uuid,uuid,uuid,uuid,uuid,text,text,text,text,date,text,text,bigint,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_vault_register_lex_document_quarantine_upload(uuid,uuid,uuid,uuid,uuid,text,text,text,text,date,text,text,bigint,text) TO service_role;

CREATE OR REPLACE FUNCTION public.fkt_vault_finish_lex_document_scan(
  _version_id uuid,_actor_id uuid,_status text,_scan_sha256 text,_detected_mime_type text,
  _engine text,_engine_version text,_signature_version text,_promoted_storage_path text
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE p private.fkt_lex_document_uploads%ROWTYPE; v_id uuid;
BEGIN
  SELECT * INTO p FROM private.fkt_lex_document_uploads WHERE version_id=_version_id FOR UPDATE;
  IF NOT FOUND OR p.actor_id<>_actor_id THEN RAISE EXCEPTION 'Contexto Lex inválido' USING ERRCODE='42501'; END IF;
  IF _status NOT IN ('clean','infected','unsupported','error') OR _scan_sha256 IS NULL OR _scan_sha256 !~ '^[0-9a-f]{64}$'
    OR NULLIF(btrim(_engine),'') IS NULL OR NULLIF(btrim(_engine_version),'') IS NULL
    OR NULLIF(btrim(_signature_version),'') IS NULL OR NULLIF(btrim(_detected_mime_type),'') IS NULL THEN
    RAISE EXCEPTION 'Resultado antimalware inválido' USING ERRCODE='22023';
  END IF;
  PERFORM set_config('request.jwt.claim.sub',p.actor_id::text,true);
  IF NOT private.workspace_can_write(p.workspace_id) OR NOT private.workspace_module_is_active(p.workspace_id,'juridico')
    OR NOT EXISTS(SELECT 1 FROM public.juridico_processos WHERE id=p.process_id AND workspace_id=p.workspace_id) THEN
    RAISE EXCEPTION 'Autorização Lex deixou de ser válida' USING ERRCODE='42501';
  END IF;
  IF _status='clean' AND (_promoted_storage_path IS NULL OR _promoted_storage_path <>
      (SELECT storage_path FROM private.fkt_document_versions WHERE id=_version_id)
      OR NOT EXISTS(SELECT 1 FROM storage.objects o JOIN private.fkt_document_versions v ON v.id=_version_id
        WHERE o.bucket_id='documentos' AND o.name=_promoted_storage_path
        AND (o.metadata->>'size')::bigint=v.byte_size AND lower(o.metadata->>'mimetype')=lower(_detected_mime_type))) THEN
    RAISE EXCEPTION 'Objecto promovido inválido' USING ERRCODE='23514';
  END IF;
  UPDATE private.fkt_document_versions SET security_status=_status,scan_sha256=_scan_sha256,
    detected_mime_type=lower(_detected_mime_type),scan_engine=btrim(_engine)||' '||btrim(_engine_version),
    scan_signature_version=btrim(_signature_version),
    storage_bucket=CASE WHEN _status='clean' THEN 'documentos' ELSE storage_bucket END,
    storage_path=CASE WHEN _status='clean' THEN _promoted_storage_path ELSE storage_path END
  WHERE id=_version_id AND security_status='scanning' AND checksum_sha256=_scan_sha256
    AND lower(detected_mime_type)=lower(_detected_mime_type);
  IF NOT FOUND THEN RAISE EXCEPTION 'Estado/hash da análise não coincidem' USING ERRCODE='23514'; END IF;
  IF _status='clean' THEN
    INSERT INTO public.juridico_documentos(id,processo_id,workspace_id,nome,categoria,ficheiro_url,versao,data_documento,notas)
    VALUES(p.document_id,p.process_id,p.workspace_id,p.nome,p.categoria,_promoted_storage_path,1,p.data_documento,p.notas);
    INSERT INTO private.fkt_document_events(workspace_id,document_id,version_id,actor_id,event_type,event_data)
    VALUES(p.workspace_id,p.document_id,_version_id,p.actor_id,'document_linked',jsonb_build_object('source_module','juridico','process_id',p.process_id));
    v_id:=p.document_id;
  END IF;
  RETURN v_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.fkt_vault_finish_lex_document_scan(uuid,uuid,text,text,text,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_vault_finish_lex_document_scan(uuid,uuid,text,text,text,text,text,text,text) TO service_role;

DROP POLICY IF EXISTS juridico_documentos_insert ON public.juridico_documentos;
DROP POLICY IF EXISTS "workspace_members_access" ON public.juridico_documentos;
CREATE POLICY juridico_documentos_insert ON public.juridico_documentos FOR INSERT TO authenticated WITH CHECK (false);

DROP POLICY IF EXISTS fkt_lex_documents_workspace_insert ON storage.objects;
CREATE POLICY fkt_lex_documents_workspace_insert ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id='documentos' AND cardinality(storage.foldername(name))=3 AND false);

COMMIT;

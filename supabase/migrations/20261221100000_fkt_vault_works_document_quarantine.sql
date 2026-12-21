BEGIN;

CREATE TABLE private.fkt_works_document_uploads (
  version_id uuid PRIMARY KEY REFERENCES private.fkt_document_versions(id) ON DELETE RESTRICT,
  document_id uuid NOT NULL,
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  obra_id uuid NOT NULL REFERENCES public.obras(id) ON DELETE RESTRICT,
  titulo text NOT NULL,
  categoria text NOT NULL,
  entidade_origem text,
  identificador text,
  codigo_desenho text,
  data_documento date,
  notas text,
  revisao text,
  visita_id uuid,
  ocorrencia_id uuid,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT fkt_works_document_uploads_target CHECK (visita_id IS NOT NULL OR ocorrencia_id IS NOT NULL)
);
ALTER TABLE private.fkt_works_document_uploads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.fkt_works_document_uploads FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.fkt_vault_register_works_document_quarantine_upload(
  _actor_id uuid, _document_id uuid, _version_id uuid, _workspace_id uuid, _obra_id uuid,
  _storage_path text, _original_name text, _title text, _category text,
  _entity_origin text, _identifier text, _drawing_code text, _document_date date,
  _notes text, _revision text, _visit_id uuid, _occurrence_id uuid,
  _mime_type text, _byte_size bigint, _checksum_sha256 text, _existing_document_id uuid DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE v_existing private.fkt_works_document_uploads%ROWTYPE;
BEGIN
  IF _actor_id IS NULL OR _document_id IS NULL OR _version_id IS NULL OR _workspace_id IS NULL OR _obra_id IS NULL
    OR _original_name IS NULL OR char_length(btrim(_original_name)) NOT BETWEEN 1 AND 255
    OR _title IS NULL OR char_length(btrim(_title)) NOT BETWEEN 1 AND 240
    OR _category IS NULL OR char_length(btrim(_category)) NOT BETWEEN 1 AND 80
    OR _mime_type NOT IN ('application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'text/plain','image/jpeg','image/png')
    OR _byte_size NOT BETWEEN 1 AND 26214400
    OR _checksum_sha256 IS NULL OR _checksum_sha256 !~ '^[0-9a-f]{64}$'
    OR (_notes IS NOT NULL AND char_length(_notes)>10000)
    OR (_revision IS NOT NULL AND char_length(btrim(_revision))=0)
    OR (_drawing_code IS NOT NULL AND char_length(btrim(_drawing_code))=0)
    OR (_visit_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.obras_visitas v WHERE v.id=_visit_id AND v.workspace_id=_workspace_id AND v.obra_id=_obra_id))
    OR (_occurrence_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.obras_ocorrencias o WHERE o.id=_occurrence_id AND o.workspace_id=_workspace_id AND o.obra_id=_obra_id))
  THEN RAISE EXCEPTION 'Metadados de documento Works inválidos' USING ERRCODE='22023'; END IF;
  PERFORM set_config('request.jwt.claim.sub',_actor_id::text,true);
  IF NOT private.obras_can_write(_workspace_id)
    OR NOT private.workspace_module_is_active(_workspace_id,'obras')
    OR NOT EXISTS (SELECT 1 FROM public.obras o WHERE o.id=_obra_id AND o.workspace_id=_workspace_id)
  THEN RAISE EXCEPTION 'Sem autorização para arquivar documento nesta obra' USING ERRCODE='42501'; END IF;
  IF _existing_document_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.obras_documentos d WHERE d.id=_existing_document_id AND d.workspace_id=_workspace_id AND d.obra_id=_obra_id) THEN RAISE EXCEPTION 'Documento de destino inválido' USING ERRCODE='42501'; END IF;
  IF _storage_path IS NULL OR left(_storage_path,char_length(_workspace_id::text||'/'||_obra_id::text||'/'||_document_id::text||'/'||_version_id::text||'/'))
    <> _workspace_id::text||'/'||_obra_id::text||'/'||_document_id::text||'/'||_version_id::text||'/' OR position('..' in _storage_path)>0
  THEN RAISE EXCEPTION 'Caminho de quarentena inválido' USING ERRCODE='22023'; END IF;
  IF NOT EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id='fkt-vault-quarantine' AND o.name=_storage_path
    AND (o.metadata->>'size')::bigint=_byte_size AND lower(o.metadata->>'mimetype')=lower(_mime_type))
  THEN RAISE EXCEPTION 'Objecto de quarentena não corresponde aos metadados' USING ERRCODE='23514'; END IF;
  SELECT * INTO v_existing FROM private.fkt_works_document_uploads WHERE version_id=_version_id FOR UPDATE;
  IF FOUND THEN
    IF v_existing.actor_id<>_actor_id OR v_existing.document_id<>_document_id OR v_existing.workspace_id<>_workspace_id OR v_existing.obra_id<>_obra_id
    THEN RAISE EXCEPTION 'Conflito no registo do documento' USING ERRCODE='23505'; END IF;
    RETURN v_existing.document_id;
  END IF;
  IF _existing_document_id IS NULL THEN
    INSERT INTO private.fkt_documents(id,workspace_id,title,category,description,source_module_slug,source_entity_type,source_entity_id,created_by)
    VALUES(_document_id,_workspace_id,btrim(_title),_category,'Documento Works em quarentena até à análise antimalware.','obras','obras',_obra_id,_actor_id);
  ELSE
    _document_id := _existing_document_id;
    IF NOT EXISTS (SELECT 1 FROM private.fkt_documents fd WHERE fd.id=_document_id) THEN
      INSERT INTO private.fkt_documents(id,workspace_id,title,category,description,source_module_slug,source_entity_type,source_entity_id,created_by)
      SELECT d.id,d.workspace_id,d.titulo,d.categoria,'Documento Works existente migrado para o Cofre.','obras','obras',d.obra_id,d.created_by
      FROM public.obras_documentos d WHERE d.id=_document_id AND d.workspace_id=_workspace_id AND d.obra_id=_obra_id;
    END IF;
  END IF;
  INSERT INTO private.fkt_document_versions(id,document_id,workspace_id,version_number,storage_bucket,storage_path,
    original_name,detected_mime_type,byte_size,checksum_sha256,security_status,uploaded_by)
  SELECT _version_id,_document_id,_workspace_id,COALESCE(MAX(version_number),0)+1,'fkt-vault-quarantine',_storage_path,btrim(_original_name),
    lower(_mime_type),_byte_size,_checksum_sha256,'pending',_actor_id FROM private.fkt_document_versions WHERE document_id=_document_id;
  INSERT INTO private.fkt_works_document_uploads(version_id,document_id,actor_id,workspace_id,obra_id,titulo,categoria,
    entidade_origem,identificador,codigo_desenho,data_documento,notas,revisao,visita_id,ocorrencia_id)
  VALUES(_version_id,_document_id,_actor_id,_workspace_id,_obra_id,btrim(_title),_category,
    NULLIF(btrim(_entity_origin),''),NULLIF(btrim(_identifier),''),NULLIF(btrim(_drawing_code),''),_document_date,
    _notes,NULLIF(btrim(_revision),''),_visit_id,_occurrence_id);
  INSERT INTO private.fkt_document_events(workspace_id,document_id,version_id,actor_id,event_type,event_data)
  VALUES(_workspace_id,_document_id,_version_id,_actor_id,'version_uploaded',jsonb_build_object('security_status','pending','storage_bucket','fkt-vault-quarantine'));
  IF _existing_document_id IS NULL THEN
    INSERT INTO private.fkt_document_events(workspace_id,document_id,version_id,actor_id,event_type,event_data)
    VALUES(_workspace_id,_document_id,_version_id,_actor_id,'document_created',jsonb_build_object('source_module','obras','obra_id',_obra_id));
  END IF;
  RETURN _document_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fkt_vault_finish_works_document_scan(
  _version_id uuid, _actor_id uuid, _scan_sha256 text, _detected_mime_type text,
  _engine text, _engine_version text, _signature_version text, _promoted_storage_path text
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  p private.fkt_works_document_uploads%ROWTYPE;
  v_version uuid;
BEGIN
  SELECT * INTO p FROM private.fkt_works_document_uploads WHERE version_id=_version_id FOR UPDATE;
  IF NOT FOUND OR p.actor_id<>_actor_id THEN RAISE EXCEPTION 'Contexto de documento Works inválido' USING ERRCODE='42501'; END IF;
  PERFORM set_config('request.jwt.claim.sub',p.actor_id::text,true);
  IF NOT private.obras_can_write(p.workspace_id) OR NOT private.workspace_module_is_active(p.workspace_id,'obras')
    OR NOT EXISTS(SELECT 1 FROM public.obras WHERE id=p.obra_id AND workspace_id=p.workspace_id)
  THEN RAISE EXCEPTION 'Autorização Works deixou de ser válida' USING ERRCODE='42501'; END IF;
  IF _promoted_storage_path IS NULL OR _promoted_storage_path <>
    (SELECT storage_path FROM private.fkt_document_versions WHERE id=_version_id)
    OR NOT EXISTS(SELECT 1 FROM storage.objects o JOIN private.fkt_document_versions v ON v.id=_version_id
      WHERE o.bucket_id='obras-documentos' AND o.name=_promoted_storage_path
      AND (o.metadata->>'size')::bigint=v.byte_size AND lower(o.metadata->>'mimetype')=lower(_detected_mime_type))
  THEN RAISE EXCEPTION 'Objecto promovido inválido' USING ERRCODE='23514'; END IF;
  PERFORM public.fkt_vault_finish_document_scan(_version_id,'clean',_scan_sha256,_detected_mime_type,
    _engine,_engine_version,_signature_version,'obras-documentos',_promoted_storage_path);
  IF NOT EXISTS (SELECT 1 FROM public.obras_documentos WHERE id=p.document_id) THEN
    INSERT INTO public.obras_documentos(id,workspace_id,obra_id,titulo,categoria,entidade_origem,identificador,codigo_desenho,data_documento,notas,created_by)
    VALUES(p.document_id,p.workspace_id,p.obra_id,p.titulo,p.categoria,p.entidade_origem,p.identificador,p.codigo_desenho,p.data_documento,p.notas,p.actor_id);
  END IF;
  INSERT INTO public.obras_documento_versoes(documento_id,workspace_id,obra_id,numero_versao,storage_path,nome_ficheiro,mime_type,tamanho_bytes,uploaded_by,revisao)
  SELECT p.document_id,p.workspace_id,p.obra_id,COALESCE((SELECT MAX(numero_versao)+1 FROM public.obras_documento_versoes WHERE documento_id=p.document_id),1),_promoted_storage_path,v.original_name,v.detected_mime_type,v.byte_size,p.actor_id,p.revisao
  FROM private.fkt_document_versions v WHERE v.id=_version_id RETURNING id INTO v_version;
  IF p.visita_id IS NOT NULL OR p.ocorrencia_id IS NOT NULL THEN
    INSERT INTO public.obras_documentos_ligacoes(documento_id,workspace_id,obra_id,visita_id,ocorrencia_id,created_by)
    VALUES(p.document_id,p.workspace_id,p.obra_id,p.visita_id,p.ocorrencia_id,p.actor_id);
  END IF;
  INSERT INTO private.fkt_document_events(workspace_id,document_id,version_id,actor_id,event_type,event_data)
  VALUES(p.workspace_id,p.document_id,_version_id,p.actor_id,'document_linked',jsonb_build_object('source_module','obras','obra_id',p.obra_id));
  RETURN p.document_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_vault_register_works_document_quarantine_upload(uuid,uuid,uuid,uuid,uuid,text,text,text,text,text,text,text,date,text,text,uuid,uuid,text,bigint,text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_vault_register_works_document_quarantine_upload(uuid,uuid,uuid,uuid,uuid,text,text,text,text,text,text,text,date,text,text,uuid,uuid,text,bigint,text,uuid) TO service_role;
REVOKE ALL ON FUNCTION public.fkt_vault_finish_works_document_scan(uuid,uuid,text,text,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_vault_finish_works_document_scan(uuid,uuid,text,text,text,text,text,text) TO service_role;

DROP POLICY IF EXISTS obras_documentos_insert ON public.obras_documentos;
DROP POLICY IF EXISTS obras_documento_versoes_insert ON public.obras_documento_versoes;
DROP POLICY IF EXISTS obras_documentos_storage_insert ON storage.objects;
CREATE POLICY obras_documentos_insert ON public.obras_documentos FOR INSERT TO authenticated WITH CHECK (false);
CREATE POLICY obras_documento_versoes_insert ON public.obras_documento_versoes FOR INSERT TO authenticated WITH CHECK (false);
CREATE POLICY obras_documentos_storage_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id='obras-documentos' AND false);
DROP POLICY IF EXISTS obras_documentos_storage_select ON storage.objects;
CREATE POLICY obras_documentos_storage_select ON storage.objects FOR SELECT TO authenticated USING (
  bucket_id = 'obras-documentos'
  AND private.obras_can_read(((storage.foldername(name))[1])::uuid)
  AND EXISTS (
    SELECT 1 FROM public.obras_documento_versoes v
    JOIN public.obras o ON o.id=v.obra_id AND o.workspace_id=v.workspace_id
    WHERE v.storage_path=name
      AND v.workspace_id=((storage.foldername(name))[1])::uuid
      AND v.obra_id=((storage.foldername(name))[2])::uuid
  )
);

COMMENT ON TABLE private.fkt_works_document_uploads IS
  'Contexto privado de documentos Works em quarentena; as tabelas públicas e o bucket final só são preenchidos após análise limpa.';
COMMIT;

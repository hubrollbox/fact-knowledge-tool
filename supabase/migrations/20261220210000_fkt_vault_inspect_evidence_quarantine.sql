BEGIN;

CREATE TABLE private.fkt_inspect_evidence_uploads (
  version_id uuid PRIMARY KEY REFERENCES private.fkt_document_versions(id) ON DELETE RESTRICT,
  evidence_id uuid NOT NULL UNIQUE,
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  record_kind text NOT NULL CHECK (record_kind IN ('monitoring','cleaning','receipt','receipt_item','audit')),
  record_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE private.fkt_inspect_evidence_uploads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.fkt_inspect_evidence_uploads FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.fkt_vault_register_inspect_evidence_quarantine_upload(
  _actor_id uuid, _document_id uuid, _version_id uuid,
  _record_kind text, _record_id uuid, _storage_path text,
  _original_name text, _mime_type text, _byte_size bigint, _checksum_sha256 text
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_workspace uuid; v_org uuid; v_est uuid; v_evidence uuid;
  v_existing private.fkt_inspect_evidence_uploads%ROWTYPE;
BEGIN
  IF _actor_id IS NULL OR _document_id IS NULL OR _version_id IS NULL OR _record_id IS NULL
     OR _record_kind IS NULL OR _mime_type IS NULL OR _byte_size IS NULL
     OR _record_kind NOT IN ('monitoring','cleaning','receipt','receipt_item','audit')
     OR _original_name IS NULL OR char_length(btrim(_original_name)) NOT BETWEEN 1 AND 255
     OR _mime_type NOT IN ('application/pdf','image/jpeg','image/png')
     OR _byte_size NOT BETWEEN 1 AND 10485760
     OR _checksum_sha256 IS NULL OR char_length(_checksum_sha256) <> 64
     OR translate(_checksum_sha256,'0123456789abcdef','') <> '' THEN
    RAISE EXCEPTION 'Metadados de evidência Inspect inválidos' USING ERRCODE='22023';
  END IF;

  PERFORM set_config('request.jwt.claim.sub',_actor_id::text,true);
  IF _record_kind='audit' THEN
    IF NOT private.inspect_can_upload_audit_evidence(_record_id) THEN
      RAISE EXCEPTION 'Sem permissão para anexar evidência à auditoria' USING ERRCODE='42501';
    END IF;
    SELECT a.inspect_organisation_id,a.establishment_id,io.workspace_id
      INTO v_org,v_est,v_workspace
    FROM public.inspect_audits a JOIN public.inspect_organisations io ON io.id=a.inspect_organisation_id
    WHERE a.id=_record_id;
  ELSE
    IF NOT private.inspect_can_access_record_evidence(_record_kind,_record_id) THEN
      RAISE EXCEPTION 'Sem permissão para anexar evidência ao registo' USING ERRCODE='42501';
    END IF;
    IF _record_kind='monitoring' THEN
      SELECT r.inspect_organisation_id,r.establishment_id,io.workspace_id INTO v_org,v_est,v_workspace
      FROM public.inspect_monitoring_records r JOIN public.inspect_organisations io ON io.id=r.inspect_organisation_id WHERE r.id=_record_id;
    ELSIF _record_kind='cleaning' THEN
      SELECT r.inspect_organisation_id,r.establishment_id,io.workspace_id INTO v_org,v_est,v_workspace
      FROM public.inspect_cleaning_records r JOIN public.inspect_organisations io ON io.id=r.inspect_organisation_id WHERE r.id=_record_id;
    ELSIF _record_kind='receipt' THEN
      SELECT r.inspect_organisation_id,r.establishment_id,io.workspace_id INTO v_org,v_est,v_workspace
      FROM public.inspect_receipts r JOIN public.inspect_organisations io ON io.id=r.inspect_organisation_id WHERE r.id=_record_id;
    ELSE
      SELECT r.inspect_organisation_id,r.establishment_id,io.workspace_id INTO v_org,v_est,v_workspace
      FROM public.inspect_receipt_items r JOIN public.inspect_organisations io ON io.id=r.inspect_organisation_id WHERE r.id=_record_id;
    END IF;
  END IF;
  IF v_workspace IS NULL OR NOT private.workspace_module_is_active(v_workspace,'inspect') THEN
    RAISE EXCEPTION 'Workspace ou módulo Inspect inactivo' USING ERRCODE='42501';
  END IF;
  IF _storage_path IS NULL OR left(_storage_path,char_length(_actor_id::text||'/'||v_org::text||'/'||v_est::text||'/'||_record_kind||'/'||_record_id::text||'/'))
     <> _actor_id::text||'/'||v_org::text||'/'||v_est::text||'/'||_record_kind||'/'||_record_id::text||'/'
     OR position('..' in _storage_path)>0 THEN
    RAISE EXCEPTION 'Caminho de quarentena inválido' USING ERRCODE='22023';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM storage.objects o
    WHERE o.bucket_id='fkt-vault-quarantine' AND o.name=_storage_path
      AND (o.metadata->>'size')::bigint=_byte_size AND lower(o.metadata->>'mimetype')=lower(_mime_type)) THEN
    RAISE EXCEPTION 'Objecto de quarentena não corresponde aos metadados' USING ERRCODE='23514';
  END IF;

  SELECT * INTO v_existing FROM private.fkt_inspect_evidence_uploads WHERE version_id=_version_id FOR UPDATE;
  IF FOUND THEN
    IF v_existing.actor_id<>_actor_id OR v_existing.workspace_id<>v_workspace
       OR v_existing.record_kind<>_record_kind OR v_existing.record_id<>_record_id THEN
      RAISE EXCEPTION 'Conflito de idempotência da evidência' USING ERRCODE='23505';
    END IF;
    RETURN v_existing.evidence_id;
  END IF;

  v_evidence := gen_random_uuid();
  INSERT INTO private.fkt_documents(id,workspace_id,title,category,description,source_module_slug,source_entity_type,source_entity_id,created_by)
  VALUES(_document_id,v_workspace,'Evidência Inspect','evidencia','Evidência em quarentena até à análise antimalware.',
    'inspect',CASE WHEN _record_kind='audit' THEN 'inspect_audits' ELSE 'inspect_record' END,_record_id,_actor_id);
  INSERT INTO private.fkt_document_versions(id,document_id,workspace_id,version_number,storage_bucket,storage_path,
    original_name,detected_mime_type,byte_size,checksum_sha256,security_status,uploaded_by)
  VALUES(_version_id,_document_id,v_workspace,1,'fkt-vault-quarantine',_storage_path,btrim(_original_name),
    lower(_mime_type),_byte_size,_checksum_sha256,'pending',_actor_id);
  INSERT INTO private.fkt_inspect_evidence_uploads(version_id,evidence_id,actor_id,workspace_id,
    inspect_organisation_id,establishment_id,record_kind,record_id)
  VALUES(_version_id,v_evidence,_actor_id,v_workspace,v_org,v_est,_record_kind,_record_id);
  INSERT INTO private.fkt_document_events(workspace_id,document_id,version_id,actor_id,event_type,event_data)
  VALUES(v_workspace,_document_id,_version_id,_actor_id,'document_created',
    jsonb_build_object('source_module','inspect','record_kind',_record_kind,'record_id',_record_id));
  RETURN v_evidence;
END;
$function$;
REVOKE ALL ON FUNCTION public.fkt_vault_register_inspect_evidence_quarantine_upload(uuid,uuid,uuid,text,uuid,text,text,text,bigint,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_vault_register_inspect_evidence_quarantine_upload(uuid,uuid,uuid,text,uuid,text,text,text,bigint,text) TO service_role;

CREATE OR REPLACE FUNCTION public.fkt_vault_finish_inspect_evidence_scan(
  _version_id uuid, _actor_id uuid, _status text, _scan_sha256 text, _detected_mime_type text,
  _engine text, _engine_version text, _signature_version text, _promoted_storage_path text
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  p private.fkt_inspect_evidence_uploads%ROWTYPE; v_doc uuid; v_id uuid;
BEGIN
  SELECT * INTO p FROM private.fkt_inspect_evidence_uploads WHERE version_id=_version_id FOR UPDATE;
  IF NOT FOUND OR p.actor_id<>_actor_id THEN RAISE EXCEPTION 'Contexto Inspect inválido' USING ERRCODE='42501'; END IF;
  IF _status NOT IN ('clean','infected','unsupported','error') OR _scan_sha256 IS NULL
     OR _scan_sha256 !~ '^[0-9a-f]{64}$' OR NULLIF(btrim(_engine),'') IS NULL
     OR NULLIF(btrim(_engine_version),'') IS NULL OR NULLIF(btrim(_signature_version),'') IS NULL
     OR NULLIF(btrim(_detected_mime_type),'') IS NULL THEN
    RAISE EXCEPTION 'Resultado antimalware inválido' USING ERRCODE='22023';
  END IF;
  PERFORM set_config('request.jwt.claim.sub',p.actor_id::text,true);
  IF p.record_kind='audit' THEN
    IF NOT private.inspect_can_upload_audit_evidence(p.record_id) THEN
      RAISE EXCEPTION 'Autorização da auditoria deixou de ser válida' USING ERRCODE='42501';
    END IF;
  ELSIF NOT private.inspect_can_access_record_evidence(p.record_kind,p.record_id) THEN
    RAISE EXCEPTION 'Autorização do registo deixou de ser válida' USING ERRCODE='42501';
  END IF;
  IF NOT private.workspace_module_is_active(p.workspace_id,'inspect') THEN
    RAISE EXCEPTION 'Módulo Inspect inactivo' USING ERRCODE='42501';
  END IF;
  IF _status='clean' AND (_promoted_storage_path IS NULL OR _promoted_storage_path <>
      (SELECT storage_path FROM private.fkt_document_versions WHERE id=_version_id)
      OR NOT EXISTS (SELECT 1 FROM storage.objects o JOIN private.fkt_document_versions v ON v.id=_version_id
        WHERE o.bucket_id='inspect-evidencias' AND o.name=_promoted_storage_path
          AND (o.metadata->>'size')::bigint=v.byte_size
          AND lower(o.metadata->>'mimetype')=lower(_detected_mime_type))) THEN
    RAISE EXCEPTION 'Objecto promovido inválido' USING ERRCODE='23514';
  END IF;
  UPDATE private.fkt_document_versions
  SET security_status=_status,scan_sha256=_scan_sha256,detected_mime_type=lower(_detected_mime_type),
      scan_engine=btrim(_engine)||' '||btrim(_engine_version),scan_signature_version=btrim(_signature_version),
      storage_bucket=CASE WHEN _status='clean' THEN 'inspect-evidencias' ELSE storage_bucket END,
      storage_path=CASE WHEN _status='clean' THEN _promoted_storage_path ELSE storage_path END
  WHERE id=_version_id AND security_status='scanning' AND checksum_sha256=_scan_sha256
    AND lower(detected_mime_type)=lower(_detected_mime_type);
  IF NOT FOUND THEN RAISE EXCEPTION 'Estado/hash da análise não coincidem' USING ERRCODE='23514'; END IF;
  SELECT document_id INTO v_doc FROM private.fkt_document_versions WHERE id=_version_id;
  IF _status='clean' THEN
    IF p.record_kind='audit' THEN
      INSERT INTO public.inspect_audit_evidence(inspect_organisation_id,establishment_id,audit_id,evidence_kind,
        storage_path,original_name,mime_type,size_bytes,uploaded_by)
      SELECT p.inspect_organisation_id,p.establishment_id,p.record_id,
        CASE WHEN lower(_detected_mime_type)='application/pdf' THEN 'document' ELSE 'photo' END,
        _promoted_storage_path,v.original_name,lower(_detected_mime_type),v.byte_size,p.actor_id
      FROM private.fkt_document_versions v WHERE v.id=_version_id RETURNING id INTO v_id;
    ELSE
      INSERT INTO public.inspect_record_evidence(inspect_organisation_id,establishment_id,record_kind,
        monitoring_record_id,cleaning_record_id,receipt_id,receipt_item_id,storage_path,original_name,mime_type,size_bytes,uploaded_by)
      SELECT p.inspect_organisation_id,p.establishment_id,p.record_kind,
        CASE WHEN p.record_kind='monitoring' THEN p.record_id END,
        CASE WHEN p.record_kind='cleaning' THEN p.record_id END,
        CASE WHEN p.record_kind='receipt' THEN p.record_id END,
        CASE WHEN p.record_kind='receipt_item' THEN p.record_id END,
        _promoted_storage_path,v.original_name,lower(_detected_mime_type),v.byte_size,p.actor_id
      FROM private.fkt_document_versions v WHERE v.id=_version_id RETURNING id INTO v_id;
    END IF;
    INSERT INTO private.fkt_document_events(workspace_id,document_id,version_id,actor_id,event_type,event_data)
    VALUES(p.workspace_id,v_doc,_version_id,p.actor_id,'document_linked',
      jsonb_build_object('source_module','inspect','evidence_id',v_id,'record_kind',p.record_kind,'record_id',p.record_id));
  END IF;
  RETURN v_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.fkt_vault_finish_inspect_evidence_scan(uuid,uuid,text,text,text,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_vault_finish_inspect_evidence_scan(uuid,uuid,text,text,text,text,text,text,text) TO service_role;

COMMIT;

BEGIN;

CREATE TABLE private.fkt_perito_evidence_uploads (
  version_id uuid PRIMARY KEY REFERENCES private.fkt_document_versions(id) ON DELETE RESTRICT,
  evidence_id uuid NOT NULL UNIQUE,
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  observation_id uuid NOT NULL REFERENCES public.perito_observations(id) ON DELETE RESTRICT,
  caption text,
  captured_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE private.fkt_perito_evidence_uploads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.fkt_perito_evidence_uploads FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.fkt_vault_register_perito_evidence_quarantine_upload(
  _actor_id uuid, _document_id uuid, _version_id uuid, _workspace_id uuid,
  _observation_id uuid, _storage_path text, _original_name text, _mime_type text,
  _byte_size bigint, _checksum_sha256 text, _caption text DEFAULT NULL,
  _captured_at timestamptz DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_id uuid := gen_random_uuid();
BEGIN
  IF _actor_id IS NULL OR _document_id IS NULL OR _version_id IS NULL
    OR _workspace_id IS NULL OR _observation_id IS NULL OR _storage_path IS NULL
    OR _original_name IS NULL OR char_length(btrim(_original_name)) NOT BETWEEN 1 AND 255
    OR _mime_type IS NULL OR _mime_type NOT IN ('image/jpeg','image/png','image/webp','application/pdf')
    OR _byte_size IS NULL OR _byte_size NOT BETWEEN 1 AND 10485760
    OR _checksum_sha256 IS NULL OR _checksum_sha256 !~ '^[0-9a-f]{64}$'
    OR (_caption IS NOT NULL AND char_length(_caption)>2000) THEN
    RAISE EXCEPTION 'Metadados de evidência Perito inválidos' USING ERRCODE='22023';
  END IF;
  PERFORM set_config('request.jwt.claim.sub',_actor_id::text,true);
  PERFORM private.perito_assert_workspace_write(_workspace_id);
  IF NOT EXISTS (
    SELECT 1 FROM public.perito_observations o
    JOIN public.workspace_modules wm ON wm.workspace_id=o.workspace_id
      AND wm.module_slug='perito' AND wm.is_active=true
    WHERE o.id=_observation_id AND o.workspace_id=_workspace_id
  ) THEN RAISE EXCEPTION 'Observação inválida ou módulo Perito inactivo' USING ERRCODE='42501'; END IF;
  IF left(_storage_path,char_length(_workspace_id::text||'/'||_observation_id::text||'/'))
      <> _workspace_id::text||'/'||_observation_id::text||'/'
    OR position('..' in _storage_path)>0 THEN
    RAISE EXCEPTION 'Caminho de quarentena inválido' USING ERRCODE='22023';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id='fkt-vault-quarantine'
    AND o.name=_storage_path AND (o.metadata->>'size')::bigint=_byte_size
    AND lower(o.metadata->>'mimetype')=lower(_mime_type)) THEN
    RAISE EXCEPTION 'Objecto de quarentena inválido' USING ERRCODE='23514';
  END IF;
  INSERT INTO private.fkt_documents(id,workspace_id,title,category,description,source_module_slug,
    source_entity_type,source_entity_id,created_by)
  VALUES(_document_id,_workspace_id,'Evidência Perito','evidencia',_caption,'perito',
    'perito_observations',_observation_id,_actor_id);
  INSERT INTO private.fkt_document_versions(id,document_id,workspace_id,version_number,storage_bucket,
    storage_path,original_name,detected_mime_type,byte_size,checksum_sha256,security_status,uploaded_by)
  VALUES(_version_id,_document_id,_workspace_id,1,'fkt-vault-quarantine',_storage_path,
    btrim(_original_name),lower(_mime_type),_byte_size,_checksum_sha256,'pending',_actor_id);
  INSERT INTO private.fkt_perito_evidence_uploads(version_id,evidence_id,actor_id,workspace_id,observation_id,caption,captured_at)
  VALUES(_version_id,v_id,_actor_id,_workspace_id,_observation_id,_caption,_captured_at);
  INSERT INTO private.fkt_document_events(workspace_id,document_id,version_id,actor_id,event_type,event_data)
  VALUES(_workspace_id,_document_id,_version_id,_actor_id,'document_created',
    jsonb_build_object('source_module','perito','observation_id',_observation_id));
  RETURN v_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.fkt_vault_register_perito_evidence_quarantine_upload(uuid,uuid,uuid,uuid,uuid,text,text,text,bigint,text,text,timestamptz)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_vault_register_perito_evidence_quarantine_upload(uuid,uuid,uuid,uuid,uuid,text,text,text,bigint,text,text,timestamptz)
 TO service_role;

CREATE OR REPLACE FUNCTION public.fkt_vault_finish_perito_evidence_scan(
  _version_id uuid, _actor_id uuid, _status text, _scan_sha256 text, _detected_mime_type text,
  _engine text, _engine_version text, _signature_version text, _promoted_storage_path text
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  p private.fkt_perito_evidence_uploads%ROWTYPE; v_doc uuid; v_id uuid;
BEGIN
  SELECT * INTO p FROM private.fkt_perito_evidence_uploads WHERE version_id=_version_id FOR UPDATE;
  IF NOT FOUND OR p.actor_id<>_actor_id THEN RAISE EXCEPTION 'Contexto Perito inválido' USING ERRCODE='42501'; END IF;
  IF _status NOT IN ('clean','infected','unsupported','error') OR _scan_sha256 IS NULL
    OR _scan_sha256 !~ '^[0-9a-f]{64}$' OR NULLIF(btrim(_engine),'') IS NULL
    OR NULLIF(btrim(_engine_version),'') IS NULL OR NULLIF(btrim(_signature_version),'') IS NULL
    OR NULLIF(btrim(_detected_mime_type),'') IS NULL THEN
    RAISE EXCEPTION 'Resultado antimalware inválido' USING ERRCODE='22023';
  END IF;
  PERFORM set_config('request.jwt.claim.sub',p.actor_id::text,true);
  PERFORM private.perito_assert_workspace_write(p.workspace_id);
  IF NOT EXISTS (SELECT 1 FROM public.perito_observations o
    JOIN public.workspace_modules wm ON wm.workspace_id=o.workspace_id AND wm.module_slug='perito' AND wm.is_active=true
    WHERE o.id=p.observation_id AND o.workspace_id=p.workspace_id) THEN
    RAISE EXCEPTION 'A autorização da observação deixou de ser válida' USING ERRCODE='42501';
  END IF;
  IF _status='clean' AND (_promoted_storage_path IS NULL
    OR _promoted_storage_path<>(SELECT storage_path FROM private.fkt_document_versions WHERE id=_version_id)
    OR NOT EXISTS (SELECT 1 FROM storage.objects o JOIN private.fkt_document_versions v ON v.id=_version_id
      WHERE o.bucket_id='fkt-perito-evidence' AND o.name=_promoted_storage_path
        AND (o.metadata->>'size')::bigint=v.byte_size AND lower(o.metadata->>'mimetype')=lower(_detected_mime_type))) THEN
    RAISE EXCEPTION 'Objecto promovido inválido' USING ERRCODE='23514';
  END IF;
  UPDATE private.fkt_document_versions SET security_status=_status,scan_sha256=_scan_sha256,
    detected_mime_type=lower(_detected_mime_type),scan_engine=btrim(_engine)||' '||btrim(_engine_version),
    scan_signature_version=btrim(_signature_version),
    storage_bucket=CASE WHEN _status='clean' THEN 'fkt-perito-evidence' ELSE storage_bucket END,
    storage_path=CASE WHEN _status='clean' THEN _promoted_storage_path ELSE storage_path END
  WHERE id=_version_id AND security_status='scanning' AND checksum_sha256=_scan_sha256
    AND lower(detected_mime_type)=lower(_detected_mime_type);
  IF NOT FOUND THEN RAISE EXCEPTION 'Estado/hash/MIME da análise não coincidem' USING ERRCODE='23514'; END IF;
  SELECT document_id INTO v_doc FROM private.fkt_document_versions WHERE id=_version_id;
  IF _status='clean' THEN
    INSERT INTO public.perito_evidence(workspace_id,observation_id,storage_bucket,storage_path,
      media_type,caption,captured_at,checksum_sha256,uploaded_by)
    SELECT p.workspace_id,p.observation_id,'fkt-perito-evidence',_promoted_storage_path,
      lower(_detected_mime_type),p.caption,p.captured_at,v.checksum_sha256,p.actor_id
    FROM private.fkt_document_versions v WHERE v.id=_version_id RETURNING id INTO v_id;
    INSERT INTO private.fkt_document_events(workspace_id,document_id,version_id,actor_id,event_type,event_data)
    VALUES(p.workspace_id,v_doc,_version_id,p.actor_id,'document_linked',
      jsonb_build_object('source_module','perito','evidence_id',v_id,'observation_id',p.observation_id));
  END IF;
  RETURN v_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.fkt_vault_finish_perito_evidence_scan(uuid,uuid,text,text,text,text,text,text,text)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_vault_finish_perito_evidence_scan(uuid,uuid,text,text,text,text,text,text,text)
 TO service_role;

DROP POLICY IF EXISTS "FKT Perito evidence upload" ON storage.objects;
CREATE POLICY "FKT Perito evidence upload" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (false);

COMMIT;

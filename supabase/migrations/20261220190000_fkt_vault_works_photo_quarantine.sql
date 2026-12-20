BEGIN;

-- Works photos use the canonical Vault quarantine and scanner lifecycle.
-- The context row keeps legacy photo metadata out of the browser until clean.
CREATE TABLE private.fkt_works_photo_uploads (
  version_id uuid PRIMARY KEY REFERENCES private.fkt_document_versions(id) ON DELETE RESTRICT,
  photo_id uuid NOT NULL UNIQUE,
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE RESTRICT,
  obra_id uuid NOT NULL REFERENCES public.obras(id) ON DELETE RESTRICT,
  action_id uuid REFERENCES public.obras_acoes(id) ON DELETE RESTRICT,
  visita_id uuid REFERENCES public.obras_visitas(id) ON DELETE RESTRICT,
  ocorrencia_id uuid REFERENCES public.obras_ocorrencias(id) ON DELETE RESTRICT,
  idempotency_key uuid,
  legenda text,
  capturada_em timestamptz,
  latitude double precision,
  longitude double precision,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT fkt_works_photo_context_target CHECK (
    (visita_id IS NOT NULL)::integer + (ocorrencia_id IS NOT NULL)::integer = 1
  ),
  CONSTRAINT fkt_works_photo_context_coordinates CHECK (
    (latitude IS NULL OR latitude BETWEEN -90 AND 90)
    AND (longitude IS NULL OR longitude BETWEEN -180 AND 180)
  ),
  CONSTRAINT fkt_works_photo_context_caption CHECK (legenda IS NULL OR char_length(legenda) <= 1000)
);

CREATE UNIQUE INDEX fkt_works_photo_field_idempotency_unique
  ON private.fkt_works_photo_uploads(actor_id, idempotency_key)
  WHERE action_id IS NOT NULL AND idempotency_key IS NOT NULL;

ALTER TABLE private.fkt_works_photo_uploads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.fkt_works_photo_uploads FROM PUBLIC, anon, authenticated, service_role;

-- Browser clients must not write photo bytes or metadata directly. The Edge
-- Function uses service_role after authenticating the actor and registering
-- the quarantine record; service_role bypasses Storage RLS.
DROP POLICY IF EXISTS obras_fotos_storage_insert ON storage.objects;
DROP POLICY IF EXISTS obras_fotos_insert ON public.obras_fotos;
REVOKE INSERT (
  id, workspace_id, visita_id, ocorrencia_id, storage_path,
  legenda, capturada_em, latitude, longitude
) ON public.obras_fotos FROM authenticated;
-- Preserve only the fixed synthetic Demo row; normal photo metadata is
-- created exclusively by the service-role finalization RPC.
GRANT INSERT (
  id, workspace_id, visita_id, ocorrencia_id, storage_path,
  legenda, capturada_em, latitude, longitude
) ON public.obras_fotos TO authenticated;
DROP POLICY IF EXISTS obras_fotos_demo_seed_insert ON public.obras_fotos;
CREATE POLICY obras_fotos_demo_seed_insert
  ON public.obras_fotos FOR INSERT TO authenticated
  WITH CHECK (
    id = 'f7140000-0000-4000-8000-000000000001'::uuid
    AND storage_path = workspace_id::text || '/f7140000-0000-4000-8000-000000000001.svg'
    AND EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = workspace_id AND w.user_id = auth.uid()
        AND w.name = 'FKT Demo Workspace'
    )
    AND EXISTS (
      SELECT 1 FROM public.workspace_modules wm
      WHERE wm.workspace_id = workspace_id
        AND wm.module_slug = 'obras' AND wm.is_active IS TRUE
    )
  );
-- The Demo seed keeps one fixed, clearly synthetic SVG fixture. It is not a
-- user photo upload and cannot be used to write any other object or workspace.
DROP POLICY IF EXISTS obras_fotos_demo_seed_insert ON storage.objects;
CREATE POLICY obras_fotos_demo_seed_insert
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'obras-fotos'
    AND name = (
      (SELECT w.id::text || '/f7140000-0000-4000-8000-000000000001.svg'
       FROM public.workspaces w
       WHERE w.user_id = auth.uid() AND w.name = 'FKT Demo Workspace'
       LIMIT 1)
    )
    AND EXISTS (
      SELECT 1 FROM public.workspace_modules wm
      WHERE wm.workspace_id = split_part(name, '/', 1)::uuid
        AND wm.module_slug = 'obras' AND wm.is_active IS TRUE
    )
  );

REVOKE ALL ON FUNCTION public.obras_campo_registar_fotografia(
  uuid,uuid,uuid,uuid,text,uuid,text,timestamptz,double precision,double precision
) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.fkt_vault_register_works_photo_quarantine_upload(
  _actor_id uuid,
  _photo_id uuid,
  _document_id uuid,
  _version_id uuid,
  _action_id uuid,
  _visita_id uuid,
  _ocorrencia_id uuid,
  _idempotency_key uuid,
  _storage_path text,
  _original_name text,
  _mime_type text,
  _byte_size bigint,
  _checksum_sha256 text,
  _legenda text DEFAULT NULL,
  _capturada_em timestamptz DEFAULT NULL,
  _latitude double precision DEFAULT NULL,
  _longitude double precision DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_workspace_id uuid;
  v_obra_id uuid;
  v_size bigint;
  v_mime text;
  v_document_id uuid;
  v_existing private.fkt_works_photo_uploads%ROWTYPE;
BEGIN
  IF _actor_id IS NULL OR _photo_id IS NULL OR _document_id IS NULL
     OR _version_id IS NULL OR _storage_path IS NULL
     OR _original_name IS NULL OR char_length(btrim(_original_name)) NOT BETWEEN 1 AND 255
     OR _mime_type IS NULL OR _mime_type NOT IN ('image/jpeg','image/png','image/webp')
     OR _byte_size IS NULL OR _byte_size NOT BETWEEN 1 AND 20971520
     OR _checksum_sha256 IS NULL OR char_length(_checksum_sha256) <> 64
     OR (_latitude IS NOT NULL AND _latitude NOT BETWEEN -90 AND 90)
     OR (_longitude IS NOT NULL AND _longitude NOT BETWEEN -180 AND 180)
     OR (_legenda IS NOT NULL AND char_length(_legenda) > 1000) THEN
    RAISE EXCEPTION 'Metadados da fotografia inválidos' USING ERRCODE = '22023';
  END IF;

  IF translate(_checksum_sha256, '0123456789abcdef', '') <> '' THEN
    RAISE EXCEPTION 'Hash SHA-256 inválido' USING ERRCODE = '22023';
  END IF;

  IF (_visita_id IS NULL) = (_ocorrencia_id IS NULL) THEN
    RAISE EXCEPTION 'É necessário indicar uma visita ou ocorrência, mas não ambas' USING ERRCODE = '22023';
  END IF;

  IF _action_id IS NOT NULL AND _idempotency_key IS NULL THEN
    RAISE EXCEPTION 'A fotografia Campo exige uma chave de idempotência' USING ERRCODE = '22023';
  END IF;

  IF _action_id IS NOT NULL THEN
    SELECT a.workspace_id, a.obra_id INTO v_workspace_id, v_obra_id
    FROM public.obras_acoes a
    JOIN public.obras_acessos_campo ac
      ON ac.workspace_id = a.workspace_id
     AND ac.user_id = _actor_id
     AND ac.estado = 'active'
     AND (ac.valid_until IS NULL OR ac.valid_until > now())
    WHERE a.id = _action_id
      AND a.responsavel_user_id = _actor_id
      AND a.estado IN ('pendente','em_curso')
      AND private.workspace_module_is_active(a.workspace_id, 'obras')
    FOR KEY SHARE OF a;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Acesso Campo ou acção Works inválidos' USING ERRCODE = '42501';
    END IF;
    IF (_visita_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.obras_acoes_registos ar
      WHERE ar.acao_id = _action_id AND ar.visita_id = _visita_id
        AND ar.workspace_id = v_workspace_id AND ar.obra_id = v_obra_id
    )) OR (_ocorrencia_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.obras_acoes_registos ar
      WHERE ar.acao_id = _action_id AND ar.ocorrencia_id = _ocorrencia_id
        AND ar.workspace_id = v_workspace_id AND ar.obra_id = v_obra_id
    )) THEN
      RAISE EXCEPTION 'A visita ou ocorrência não pertence à acção Campo' USING ERRCODE = '42501';
    END IF;
  ELSE
    SELECT x.workspace_id, x.obra_id INTO v_workspace_id, v_obra_id
    FROM (
      SELECT v.workspace_id, v.obra_id FROM public.obras_visitas v WHERE v.id = _visita_id
      UNION ALL
      SELECT o.workspace_id, o.obra_id FROM public.obras_ocorrencias o WHERE o.id = _ocorrencia_id
    ) x
    LIMIT 1;
    IF v_workspace_id IS NULL OR NOT (
      EXISTS (SELECT 1 FROM public.workspaces w WHERE w.id = v_workspace_id AND w.user_id = _actor_id)
      OR EXISTS (
        SELECT 1 FROM public.workspace_members wm
        WHERE wm.workspace_id = v_workspace_id AND wm.user_id = _actor_id
          AND wm.role IN ('editor','admin')
      )
      OR EXISTS (SELECT 1 FROM public.fkt_global_admins ga WHERE ga.user_id = _actor_id)
    ) OR NOT private.workspace_module_is_active(v_workspace_id, 'obras') THEN
      RAISE EXCEPTION 'Sem permissões para carregar fotografia neste workspace' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.obras_visitas v
    WHERE v.id = _visita_id AND v.workspace_id = v_workspace_id AND v.obra_id = v_obra_id
  ) AND _visita_id IS NOT NULL THEN
    RAISE EXCEPTION 'Visita não pertence à obra' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.obras_ocorrencias o
    WHERE o.id = _ocorrencia_id AND o.workspace_id = v_workspace_id AND o.obra_id = v_obra_id
  ) AND _ocorrencia_id IS NOT NULL THEN
    RAISE EXCEPTION 'Ocorrência não pertence à obra' USING ERRCODE = '42501';
  END IF;

  IF left(_storage_path, char_length(v_workspace_id::text || '/' || v_obra_id::text || '/' || _document_id::text || '/' || _version_id::text || '/'))
     <> v_workspace_id::text || '/' || v_obra_id::text || '/' || _document_id::text || '/' || _version_id::text || '/'
     OR position('..' in _storage_path) > 0 THEN
    RAISE EXCEPTION 'Caminho de quarentena inválido' USING ERRCODE = '22023';
  END IF;

  SELECT (o.metadata->>'size')::bigint, lower(o.metadata->>'mimetype')
    INTO v_size, v_mime
  FROM storage.objects o
  WHERE o.bucket_id = 'fkt-vault-quarantine' AND o.name = _storage_path;
  IF NOT FOUND OR v_size IS DISTINCT FROM _byte_size OR v_mime IS DISTINCT FROM _mime_type THEN
    RAISE EXCEPTION 'Objecto de quarentena não corresponde aos metadados' USING ERRCODE = '23514';
  END IF;

  SELECT * INTO v_existing
  FROM private.fkt_works_photo_uploads
  WHERE version_id = _version_id OR photo_id = _photo_id
  FOR UPDATE;
  IF FOUND THEN
    IF v_existing.version_id IS DISTINCT FROM _version_id
       OR v_existing.photo_id IS DISTINCT FROM _photo_id
       OR v_existing.actor_id IS DISTINCT FROM _actor_id
       OR v_existing.workspace_id IS DISTINCT FROM v_workspace_id
       OR v_existing.obra_id IS DISTINCT FROM v_obra_id
       OR v_existing.action_id IS DISTINCT FROM _action_id
       OR v_existing.visita_id IS DISTINCT FROM _visita_id
       OR v_existing.ocorrencia_id IS DISTINCT FROM _ocorrencia_id
       OR v_existing.idempotency_key IS DISTINCT FROM _idempotency_key
       OR v_existing.legenda IS DISTINCT FROM _legenda
       OR v_existing.capturada_em IS DISTINCT FROM _capturada_em
       OR v_existing.latitude IS DISTINCT FROM _latitude
       OR v_existing.longitude IS DISTINCT FROM _longitude THEN
      RAISE EXCEPTION 'A chave da fotografia já foi utilizada com outro conteúdo' USING ERRCODE = '23505';
    END IF;
    SELECT document_id INTO v_document_id
    FROM private.fkt_document_versions
    WHERE id = _version_id;
    RETURN v_document_id;
  END IF;

  PERFORM set_config('request.jwt.claim.sub', _actor_id::text, true);
  INSERT INTO private.fkt_documents (
    id, workspace_id, title, category, description, source_module_slug,
    source_entity_type, source_entity_id, created_by
  ) VALUES (
    _document_id, v_workspace_id, 'Fotografia Works', 'fotografia',
    'Fotografia em quarentena até à análise antimalware.',
    'obras', 'obras_fotos', _photo_id, _actor_id
  );

  INSERT INTO private.fkt_document_versions (
    id, document_id, workspace_id, version_number, storage_bucket, storage_path,
    original_name, detected_mime_type, byte_size, checksum_sha256,
    security_status, uploaded_by
  ) VALUES (
    _version_id, _document_id, v_workspace_id, 1, 'fkt-vault-quarantine',
    _storage_path, btrim(_original_name), _mime_type, _byte_size,
    _checksum_sha256, 'pending', _actor_id
  );

  INSERT INTO private.fkt_works_photo_uploads (
    version_id, photo_id, actor_id, workspace_id, obra_id, action_id,
    visita_id, ocorrencia_id, idempotency_key, legenda, capturada_em,
    latitude, longitude
  ) VALUES (
    _version_id, _photo_id, _actor_id, v_workspace_id, v_obra_id, _action_id,
    _visita_id, _ocorrencia_id, _idempotency_key, _legenda, _capturada_em,
    _latitude, _longitude
  );

  INSERT INTO private.fkt_document_events (
    workspace_id, document_id, version_id, actor_id, event_type, event_data
  ) VALUES (
    v_workspace_id, _document_id, _version_id, _actor_id, 'document_created',
    jsonb_build_object('source_module', 'obras', 'source_entity_type', 'obras_fotos')
  ), (
    v_workspace_id, _document_id, _version_id, _actor_id, 'version_uploaded',
    jsonb_build_object('security_status', 'pending', 'storage_bucket', 'fkt-vault-quarantine')
  );

  RETURN _document_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_vault_register_works_photo_quarantine_upload(
  uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,text,text,text,bigint,text,text,timestamptz,double precision,double precision
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_vault_register_works_photo_quarantine_upload(
  uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,text,text,text,bigint,text,text,timestamptz,double precision,double precision
) TO service_role;

CREATE OR REPLACE FUNCTION public.fkt_vault_get_works_photo_upload_status(
  _photo_id uuid,
  _actor_id uuid
)
RETURNS TABLE (
  document_id uuid,
  version_id uuid,
  security_status text,
  storage_path text,
  workspace_id uuid,
  visita_id uuid,
  ocorrencia_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  p record;
BEGIN
  SELECT u.*, v.document_id, v.security_status, v.storage_path
    INTO p
  FROM private.fkt_works_photo_uploads u
  JOIN private.fkt_document_versions v ON v.id = u.version_id
  WHERE u.photo_id = _photo_id AND u.actor_id = _actor_id;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF p.action_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.obras_acoes a
      JOIN public.obras_acessos_campo ac
        ON ac.workspace_id = a.workspace_id AND ac.user_id = _actor_id
       AND ac.estado = 'active' AND (ac.valid_until IS NULL OR ac.valid_until > now())
      WHERE a.id = p.action_id AND a.workspace_id = p.workspace_id
        AND a.obra_id = p.obra_id AND a.responsavel_user_id = _actor_id
        AND a.estado IN ('pendente','em_curso')
        AND private.workspace_module_is_active(a.workspace_id, 'obras')
    ) THEN
      RAISE EXCEPTION 'Acesso Campo inválido para consultar a fotografia' USING ERRCODE = '42501';
    END IF;
  ELSE
    IF NOT (
      EXISTS (SELECT 1 FROM public.workspaces w WHERE w.id = p.workspace_id AND w.user_id = _actor_id)
      OR EXISTS (
        SELECT 1 FROM public.workspace_members wm
        WHERE wm.workspace_id = p.workspace_id AND wm.user_id = _actor_id
          AND wm.role IN ('editor','admin')
      )
      OR EXISTS (SELECT 1 FROM public.fkt_global_admins ga WHERE ga.user_id = _actor_id)
    ) OR NOT private.workspace_module_is_active(p.workspace_id, 'obras') THEN
      RAISE EXCEPTION 'Acesso Escritório inválido para consultar a fotografia' USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN QUERY SELECT
    p.document_id, p.version_id, p.security_status, p.storage_path,
    p.workspace_id, p.visita_id, p.ocorrencia_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_vault_get_works_photo_upload_status(uuid,uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_vault_get_works_photo_upload_status(uuid,uuid)
  TO service_role;

-- Repeated requests may resume an in-flight scan after a lost response.
CREATE OR REPLACE FUNCTION public.fkt_vault_start_document_scan(_version_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_status text;
  v_updated integer;
BEGIN
  SELECT security_status INTO v_status
  FROM private.fkt_document_versions
  WHERE id = _version_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Versão documental não encontrada' USING ERRCODE = 'P0002';
  END IF;
  IF v_status = 'scanning' THEN
    RETURN;
  END IF;
  IF v_status NOT IN ('pending','error') THEN
    RAISE EXCEPTION 'A versão não está disponível para análise' USING ERRCODE = '23514';
  END IF;
  UPDATE private.fkt_document_versions
  SET security_status = 'scanning'
  WHERE id = _version_id AND security_status IN ('pending','error');
  GET DIAGNOSTICS v_updated = ROW_COUNT;
  IF v_updated <> 1 THEN
    RAISE EXCEPTION 'Não foi possível iniciar a análise' USING ERRCODE = '23514';
  END IF;
END;
$function$;
REVOKE ALL ON FUNCTION public.fkt_vault_start_document_scan(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_vault_start_document_scan(uuid) TO service_role;

-- Allow the trusted scanner RPC to promote clean photos as well as action files.
CREATE OR REPLACE FUNCTION public.fkt_vault_finish_document_scan(
  _version_id uuid,
  _status text,
  _scan_sha256 text,
  _detected_mime_type text,
  _engine text,
  _engine_version text,
  _signature_version text,
  _promoted_storage_bucket text,
  _promoted_storage_path text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_updated integer;
  v_engine text;
  v_expected_bucket text;
BEGIN
  SELECT CASE
    WHEN EXISTS (SELECT 1 FROM private.fkt_works_photo_uploads p WHERE p.version_id = _version_id)
      THEN 'obras-fotos'
    ELSE 'obras-acoes-anexos'
  END INTO v_expected_bucket;

  IF _version_id IS NULL OR _status IS NULL
     OR _status NOT IN ('clean', 'infected', 'unsupported', 'error')
     OR _scan_sha256 IS NULL OR _scan_sha256 !~ '^[0-9a-f]{64}$'
     OR NULLIF(btrim(_detected_mime_type), '') IS NULL
     OR NULLIF(btrim(_engine), '') IS NULL
     OR NULLIF(btrim(_engine_version), '') IS NULL
     OR NULLIF(btrim(_signature_version), '') IS NULL
     OR (_status = 'clean' AND (
       _promoted_storage_bucket IS DISTINCT FROM v_expected_bucket
       OR NULLIF(btrim(_promoted_storage_path), '') IS NULL
       OR NOT EXISTS (
         SELECT 1 FROM storage.objects o
         WHERE o.bucket_id = _promoted_storage_bucket
           AND o.name = _promoted_storage_path
           AND _promoted_storage_path = (SELECT v.storage_path FROM private.fkt_document_versions v WHERE v.id = _version_id)
           AND (o.metadata->>'size')::bigint = (
             SELECT v.byte_size FROM private.fkt_document_versions v WHERE v.id = _version_id
           )
           AND lower(o.metadata->>'mimetype') = lower(btrim(_detected_mime_type))
       )
     )) THEN
    RAISE EXCEPTION 'Resultado antimalware inválido' USING ERRCODE = '22023';
  END IF;

  v_engine := btrim(_engine) || ' ' || btrim(_engine_version);
  UPDATE private.fkt_document_versions
  SET security_status = _status,
      scan_sha256 = _scan_sha256,
      detected_mime_type = lower(btrim(_detected_mime_type)),
      scan_engine = v_engine,
      scan_signature_version = btrim(_signature_version),
      storage_bucket = CASE WHEN _status = 'clean' THEN _promoted_storage_bucket ELSE storage_bucket END,
      storage_path = CASE WHEN _status = 'clean' THEN _promoted_storage_path ELSE storage_path END
  WHERE id = _version_id AND security_status = 'scanning';

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  IF v_updated <> 1 THEN
    RAISE EXCEPTION 'A versão não está em análise ou já foi concluída' USING ERRCODE = '23514';
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_vault_finish_document_scan(uuid,text,text,text,text,text,text,text,text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_vault_finish_document_scan(uuid,text,text,text,text,text,text,text,text)
  TO service_role;

CREATE OR REPLACE FUNCTION public.fkt_vault_finish_works_photo_scan(
  _version_id uuid,
  _actor_id uuid,
  _scan_sha256 text,
  _detected_mime_type text,
  _engine text,
  _engine_version text,
  _signature_version text,
  _promoted_storage_path text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  p private.fkt_works_photo_uploads%ROWTYPE;
  v_document_id uuid;
  v_existing uuid;
BEGIN
  SELECT * INTO p
  FROM private.fkt_works_photo_uploads
  WHERE version_id = _version_id
  FOR UPDATE;
  IF NOT FOUND OR p.actor_id IS DISTINCT FROM _actor_id THEN
    RAISE EXCEPTION 'Contexto da fotografia inválido' USING ERRCODE = '42501';
  END IF;

  IF p.action_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.obras_acoes a
      JOIN public.obras_acessos_campo ac
        ON ac.workspace_id = a.workspace_id AND ac.user_id = p.actor_id
       AND ac.estado = 'active' AND (ac.valid_until IS NULL OR ac.valid_until > now())
      WHERE a.id = p.action_id AND a.workspace_id = p.workspace_id
        AND a.obra_id = p.obra_id AND a.responsavel_user_id = p.actor_id
        AND a.estado IN ('pendente','em_curso')
        AND private.workspace_module_is_active(a.workspace_id, 'obras')
    ) THEN
      RAISE EXCEPTION 'Acesso Campo deixou de ser válido' USING ERRCODE = '42501';
    END IF;
    IF (p.visita_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.obras_acoes_registos ar
      WHERE ar.acao_id = p.action_id AND ar.visita_id = p.visita_id
        AND ar.workspace_id = p.workspace_id AND ar.obra_id = p.obra_id
    )) OR (p.ocorrencia_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.obras_acoes_registos ar
      WHERE ar.acao_id = p.action_id AND ar.ocorrencia_id = p.ocorrencia_id
        AND ar.workspace_id = p.workspace_id AND ar.obra_id = p.obra_id
    )) THEN
      RAISE EXCEPTION 'A visita ou ocorrência deixou de estar associada à acção Campo' USING ERRCODE = '42501';
    END IF;
  ELSE
    IF NOT (
      EXISTS (SELECT 1 FROM public.workspaces w WHERE w.id = p.workspace_id AND w.user_id = p.actor_id)
      OR EXISTS (
        SELECT 1 FROM public.workspace_members wm
        WHERE wm.workspace_id = p.workspace_id AND wm.user_id = p.actor_id
          AND wm.role IN ('editor','admin')
      )
      OR EXISTS (SELECT 1 FROM public.fkt_global_admins ga WHERE ga.user_id = p.actor_id)
    ) OR NOT private.workspace_module_is_active(p.workspace_id, 'obras') THEN
      RAISE EXCEPTION 'Acesso Escritório deixou de ser válido' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF p.visita_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.obras_visitas v
    WHERE v.id = p.visita_id AND v.workspace_id = p.workspace_id AND v.obra_id = p.obra_id
  ) THEN RAISE EXCEPTION 'Visita inválida' USING ERRCODE = '42501'; END IF;
  IF p.ocorrencia_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.obras_ocorrencias o
    WHERE o.id = p.ocorrencia_id AND o.workspace_id = p.workspace_id AND o.obra_id = p.obra_id
  ) THEN RAISE EXCEPTION 'Ocorrência inválida' USING ERRCODE = '42501'; END IF;

  SELECT document_id INTO v_document_id
  FROM private.fkt_document_versions WHERE id = _version_id;

  PERFORM set_config('request.jwt.claim.sub', p.actor_id::text, true);
  PERFORM public.fkt_vault_finish_document_scan(
    _version_id, 'clean', _scan_sha256, _detected_mime_type, _engine,
    _engine_version, _signature_version, 'obras-fotos', _promoted_storage_path
  );

  INSERT INTO public.obras_fotos (
    id, workspace_id, visita_id, ocorrencia_id, storage_path,
    legenda, capturada_em, latitude, longitude
  ) VALUES (
    p.photo_id, p.workspace_id, p.visita_id, p.ocorrencia_id,
    _promoted_storage_path, p.legenda, COALESCE(p.capturada_em, now()),
    p.latitude, p.longitude
  );

  IF p.action_id IS NOT NULL THEN
    INSERT INTO public.obras_acoes_registos (
      workspace_id, obra_id, acao_id, visita_id, ocorrencia_id, criado_por
    ) VALUES (
      p.workspace_id, p.obra_id, p.action_id, p.visita_id, p.ocorrencia_id, p.actor_id
    ) ON CONFLICT DO NOTHING;

    INSERT INTO private.obras_campo_idempotencia (
      actor_id, operacao, idempotency_key, payload_hash, resultado_tipo, resultado_id
    ) VALUES (
      p.actor_id, 'registar_fotografia', p.idempotency_key,
      encode(extensions.digest(convert_to(jsonb_build_object(
        'acao_id', p.action_id, 'photo_id', p.photo_id, 'visita_id', p.visita_id,
        'ocorrencia_id', p.ocorrencia_id, 'storage_path', _promoted_storage_path,
        'legenda', p.legenda, 'capturada_em', p.capturada_em,
        'latitude', p.latitude, 'longitude', p.longitude
      )::text, 'UTF8'), 'sha256'), 'hex'),
      'fotografia', p.photo_id
    ) ON CONFLICT (actor_id, operacao, idempotency_key) DO UPDATE
      SET resultado_tipo = EXCLUDED.resultado_tipo, resultado_id = EXCLUDED.resultado_id
      WHERE private.obras_campo_idempotencia.payload_hash = EXCLUDED.payload_hash;
    SELECT resultado_id INTO v_existing
    FROM private.obras_campo_idempotencia
    WHERE actor_id = p.actor_id AND operacao = 'registar_fotografia'
      AND idempotency_key = p.idempotency_key;
    IF v_existing IS DISTINCT FROM p.photo_id THEN
      RAISE EXCEPTION 'Conflito de idempotência da fotografia' USING ERRCODE = '23514';
    END IF;
  END IF;

  INSERT INTO private.fkt_document_events (
    workspace_id, document_id, version_id, actor_id, event_type, event_data
  ) VALUES (
    p.workspace_id, v_document_id, _version_id, p.actor_id, 'document_linked',
    jsonb_build_object('source_module', 'obras', 'source_entity_type', 'obras_fotos', 'photo_id', p.photo_id)
  );

  RETURN p.photo_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_vault_finish_works_photo_scan(
  uuid,uuid,text,text,text,text,text,text
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_vault_finish_works_photo_scan(
  uuid,uuid,text,text,text,text,text,text
) TO service_role;

COMMENT ON TABLE private.fkt_works_photo_uploads IS
  'Contexto privado de fotografias Works em quarentena; só a finalização antimalware pode criar obras_fotos.';
COMMENT ON FUNCTION public.fkt_vault_finish_works_photo_scan(uuid,uuid,text,text,text,text,text,text) IS
  'Finaliza a versão limpa e associa a fotografia Works numa transacção, revalidando permissões e contexto. Apenas service_role.';

COMMIT;

     OR (_visita_id IS NULL) = (_ocorrencia_id IS NULL)
     OR (_action_id IS NOT NULL AND _idempotency_key IS NULL)
     OR (_latitude IS NOT NULL AND _latitude NOT BETWEEN -90 AND 90)
     OR (_longitude IS NOT NULL AND _longitude NOT BETWEEN -180 AND 180)
     OR (_legenda IS NOT NULL AND char_length(_legenda) > 1000) THEN
    RAISE EXCEPTION 'Metadados da fotografia inválidos' USING ERRCODE = '22023';
  END IF;

  IF _action_id IS NOT NULL THEN
    SELECT a.workspace_id, a.obra_id INTO v_workspace_id, v_obra_id
    FROM public.obras_acoes a
    JOIN public.obras_acessos_campo ac
      ON ac.workspace_id = a.workspace_id
     AND ac.user_id = _actor_id
     AND ac.estado = 'active'
     AND (ac.valid_until IS NULL OR ac.valid_until > now())
    WHERE a.id = _action_id
      AND a.responsavel_user_id = _actor_id
      AND a.estado IN ('pendente','em_curso')
      AND private.workspace_module_is_active(a.workspace_id, 'obras')
    FOR KEY SHARE OF a;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Acesso Campo ou acção Works inválidos' USING ERRCODE = '42501';
    END IF;
    IF (_visita_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.obras_acoes_registos ar
      WHERE ar.acao_id = _action_id AND ar.visita_id = _visita_id
        AND ar.workspace_id = v_workspace_id AND ar.obra_id = v_obra_id
    )) OR (_ocorrencia_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.obras_acoes_registos ar
      WHERE ar.acao_id = _action_id AND ar.ocorrencia_id = _ocorrencia_id
        AND ar.workspace_id = v_workspace_id AND ar.obra_id = v_obra_id
    )) THEN
      RAISE EXCEPTION 'A visita ou ocorrência não pertence à acção Campo' USING ERRCODE = '42501';
    END IF;
  ELSE
    SELECT x.workspace_id, x.obra_id INTO v_workspace_id, v_obra_id
    FROM (
      SELECT v.workspace_id, v.obra_id FROM public.obras_visitas v WHERE v.id = _visita_id
      UNION ALL
      SELECT o.workspace_id, o.obra_id FROM public.obras_ocorrencias o WHERE o.id = _ocorrencia_id
    ) x
    LIMIT 1;
    IF v_workspace_id IS NULL OR NOT public.obras_can_write(v_workspace_id)
       OR NOT private.workspace_module_is_active(v_workspace_id, 'obras') THEN
      RAISE EXCEPTION 'Sem permissões para carregar fotografia neste workspace' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.obras_visitas v
    WHERE v.id = _visita_id AND v.workspace_id = v_workspace_id AND v.obra_id = v_obra_id
  ) AND _visita_id IS NOT NULL THEN
    RAISE EXCEPTION 'Visita não pertence à obra' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.obras_ocorrencias o
    WHERE o.id = _ocorrencia_id AND o.workspace_id = v_workspace_id AND o.obra_id = v_obra_id
  ) AND _ocorrencia_id IS NOT NULL THEN
    RAISE EXCEPTION 'Ocorrência não pertence à obra' USING ERRCODE = '42501';
  END IF;

  IF left(_storage_path, char_length(v_workspace_id::text || '/' || v_obra_id::text || '/' || _document_id::text || '/' || _version_id::text || '/'))
     <> v_workspace_id::text || '/' || v_obra_id::text || '/' || _document_id::text || '/' || _version_id::text || '/'
     OR position('..' in _storage_path) > 0 THEN
    RAISE EXCEPTION 'Caminho de quarentena inválido' USING ERRCODE = '22023';
  END IF;

  SELECT (o.metadata->>'size')::bigint, lower(o.metadata->>'mimetype')
    INTO v_size, v_mime
  FROM storage.objects o
  WHERE o.bucket_id = 'fkt-vault-quarantine' AND o.name = _storage_path;
  IF NOT FOUND OR v_size IS DISTINCT FROM _byte_size OR v_mime IS DISTINCT FROM _mime_type THEN
    RAISE EXCEPTION 'Objecto de quarentena não corresponde aos metadados' USING ERRCODE = '23514';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', _actor_id::text, true);
  INSERT INTO private.fkt_documents (
    id, workspace_id, title, category, description, source_module_slug,
    source_entity_type, source_entity_id, created_by
  ) VALUES (
    _document_id, v_workspace_id, 'Fotografia Works', 'fotografia',
    'Fotografia em quarentena até à análise antimalware.',
    'obras', 'obras_fotos', _photo_id, _actor_id
  );

  INSERT INTO private.fkt_document_versions (
    id, document_id, workspace_id, version_number, storage_bucket, storage_path,
    original_name, detected_mime_type, byte_size, checksum_sha256,
    security_status, uploaded_by
  ) VALUES (
    _version_id, _document_id, v_workspace_id, 1, 'fkt-vault-quarantine',
    _storage_path, btrim(_original_name), _mime_type, _byte_size,
    _checksum_sha256, 'pending', _actor_id
  );

  INSERT INTO private.fkt_works_photo_uploads (
    version_id, photo_id, actor_id, workspace_id, obra_id, action_id,
    visita_id, ocorrencia_id, idempotency_key, legenda, capturada_em,
    latitude, longitude
  ) VALUES (
    _version_id, _photo_id, _actor_id, v_workspace_id, v_obra_id, _action_id,
    _visita_id, _ocorrencia_id, _idempotency_key, _legenda, _capturada_em,
    _latitude, _longitude
  );

  INSERT INTO private.fkt_document_events (
    workspace_id, document_id, version_id, actor_id, event_type, event_data
  ) VALUES (
    v_workspace_id, _document_id, _version_id, _actor_id, 'document_created',
    jsonb_build_object('source_module', 'obras', 'source_entity_type', 'obras_fotos')
  ), (
    v_workspace_id, _document_id, _version_id, _actor_id, 'version_uploaded',
    jsonb_build_object('security_status', 'pending', 'storage_bucket', 'fkt-vault-quarantine')
  );

  RETURN _document_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_vault_register_works_photo_quarantine_upload(
  uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,text,text,text,bigint,text,text,timestamptz,double precision,double precision
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_vault_register_works_photo_quarantine_upload(
  uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,text,text,text,bigint,text,text,timestamptz,double precision,double precision
) TO service_role;

-- Allow the trusted scanner RPC to promote clean photos as well as action files.
CREATE OR REPLACE FUNCTION public.fkt_vault_finish_document_scan(
  _version_id uuid,
  _status text,
  _scan_sha256 text,
  _detected_mime_type text,
  _engine text,
  _engine_version text,
  _signature_version text,
  _promoted_storage_bucket text,
  _promoted_storage_path text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_updated integer;
  v_engine text;
  v_expected_bucket text;
BEGIN
  SELECT CASE
    WHEN EXISTS (SELECT 1 FROM private.fkt_works_photo_uploads p WHERE p.version_id = _version_id)
      THEN 'obras-fotos'
    ELSE 'obras-acoes-anexos'
  END INTO v_expected_bucket;

  IF _version_id IS NULL OR _status IS NULL
     OR _status NOT IN ('clean', 'infected', 'unsupported', 'error')
     OR _scan_sha256 IS NULL OR _scan_sha256 !~ '^[0-9a-f]{64}$'
     OR NULLIF(btrim(_detected_mime_type), '') IS NULL
     OR NULLIF(btrim(_engine), '') IS NULL
     OR NULLIF(btrim(_engine_version), '') IS NULL
     OR NULLIF(btrim(_signature_version), '') IS NULL
     OR (_status = 'clean' AND (
       _promoted_storage_bucket IS DISTINCT FROM v_expected_bucket
       OR NULLIF(btrim(_promoted_storage_path), '') IS NULL
       OR NOT EXISTS (
         SELECT 1 FROM storage.objects o
         WHERE o.bucket_id = _promoted_storage_bucket
           AND o.name = _promoted_storage_path
           AND _promoted_storage_path = (SELECT v.storage_path FROM private.fkt_document_versions v WHERE v.id = _version_id)
           AND (o.metadata->>'size')::bigint = (
             SELECT v.byte_size FROM private.fkt_document_versions v WHERE v.id = _version_id
           )
           AND lower(o.metadata->>'mimetype') = lower(btrim(_detected_mime_type))
       )
     )) THEN
    RAISE EXCEPTION 'Resultado antimalware inválido' USING ERRCODE = '22023';
  END IF;

  v_engine := btrim(_engine) || ' ' || btrim(_engine_version);
  UPDATE private.fkt_document_versions
  SET security_status = _status,
      scan_sha256 = _scan_sha256,
      detected_mime_type = lower(btrim(_detected_mime_type)),
      scan_engine = v_engine,
      scan_signature_version = btrim(_signature_version),
      storage_bucket = CASE WHEN _status = 'clean' THEN _promoted_storage_bucket ELSE storage_bucket END,
      storage_path = CASE WHEN _status = 'clean' THEN _promoted_storage_path ELSE storage_path END
  WHERE id = _version_id AND security_status = 'scanning';

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  IF v_updated <> 1 THEN
    RAISE EXCEPTION 'A versão não está em análise ou já foi concluída' USING ERRCODE = '23514';
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_vault_finish_document_scan(uuid,text,text,text,text,text,text,text,text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_vault_finish_document_scan(uuid,text,text,text,text,text,text,text,text)
  TO service_role;

CREATE OR REPLACE FUNCTION public.fkt_vault_finish_works_photo_scan(
  _version_id uuid,
  _actor_id uuid,
  _scan_sha256 text,
  _detected_mime_type text,
  _engine text,
  _engine_version text,
  _signature_version text,
  _promoted_storage_path text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  p private.fkt_works_photo_uploads%ROWTYPE;
  v_document_id uuid;
  v_existing uuid;
BEGIN
  SELECT * INTO p
  FROM private.fkt_works_photo_uploads
  WHERE version_id = _version_id
  FOR UPDATE;
  IF NOT FOUND OR p.actor_id IS DISTINCT FROM _actor_id THEN
    RAISE EXCEPTION 'Contexto da fotografia inválido' USING ERRCODE = '42501';
  END IF;

  IF p.action_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.obras_acoes a
      JOIN public.obras_acessos_campo ac
        ON ac.workspace_id = a.workspace_id AND ac.user_id = p.actor_id
       AND ac.estado = 'active' AND (ac.valid_until IS NULL OR ac.valid_until > now())
      WHERE a.id = p.action_id AND a.workspace_id = p.workspace_id
        AND a.obra_id = p.obra_id AND a.responsavel_user_id = p.actor_id
        AND a.estado IN ('pendente','em_curso')
        AND private.workspace_module_is_active(a.workspace_id, 'obras')
    ) THEN
      RAISE EXCEPTION 'Acesso Campo deixou de ser válido' USING ERRCODE = '42501';
    END IF;
  ELSE
    IF NOT public.obras_can_write(p.workspace_id)
       OR NOT private.workspace_module_is_active(p.workspace_id, 'obras') THEN
      RAISE EXCEPTION 'Acesso Escritório deixou de ser válido' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF p.visita_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.obras_visitas v
    WHERE v.id = p.visita_id AND v.workspace_id = p.workspace_id AND v.obra_id = p.obra_id
  ) THEN RAISE EXCEPTION 'Visita inválida' USING ERRCODE = '42501'; END IF;
  IF p.ocorrencia_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.obras_ocorrencias o
    WHERE o.id = p.ocorrencia_id AND o.workspace_id = p.workspace_id AND o.obra_id = p.obra_id
  ) THEN RAISE EXCEPTION 'Ocorrência inválida' USING ERRCODE = '42501'; END IF;

  SELECT document_id INTO v_document_id
  FROM private.fkt_document_versions WHERE id = _version_id;

  PERFORM set_config('request.jwt.claim.sub', p.actor_id::text, true);
  PERFORM public.fkt_vault_finish_document_scan(
    _version_id, 'clean', _scan_sha256, _detected_mime_type, _engine,
    _engine_version, _signature_version, 'obras-fotos', _promoted_storage_path
  );

  INSERT INTO public.obras_fotos (
    id, workspace_id, visita_id, ocorrencia_id, storage_path,
    legenda, capturada_em, latitude, longitude
  ) VALUES (
    p.photo_id, p.workspace_id, p.visita_id, p.ocorrencia_id,
    _promoted_storage_path, p.legenda, COALESCE(p.capturada_em, now()),
    p.latitude, p.longitude
  );

  IF p.action_id IS NOT NULL THEN
    INSERT INTO public.obras_acoes_registos (
      workspace_id, obra_id, acao_id, visita_id, ocorrencia_id, criado_por
    ) VALUES (
      p.workspace_id, p.obra_id, p.action_id, p.visita_id, p.ocorrencia_id, p.actor_id
    ) ON CONFLICT DO NOTHING;

    INSERT INTO private.obras_campo_idempotencia (
      actor_id, operacao, idempotency_key, payload_hash, resultado_tipo, resultado_id
    ) VALUES (
      p.actor_id, 'registar_fotografia', p.idempotency_key,
      encode(extensions.digest(convert_to(jsonb_build_object(
        'acao_id', p.action_id, 'photo_id', p.photo_id, 'visita_id', p.visita_id,
        'ocorrencia_id', p.ocorrencia_id, 'storage_path', _promoted_storage_path,
        'legenda', p.legenda, 'capturada_em', p.capturada_em,
        'latitude', p.latitude, 'longitude', p.longitude
      )::text, 'UTF8'), 'sha256'), 'hex'),
      'fotografia', p.photo_id
    ) ON CONFLICT (actor_id, operacao, idempotency_key) DO UPDATE
      SET resultado_tipo = EXCLUDED.resultado_tipo, resultado_id = EXCLUDED.resultado_id
      WHERE private.obras_campo_idempotencia.payload_hash = EXCLUDED.payload_hash;
    SELECT resultado_id INTO v_existing
    FROM private.obras_campo_idempotencia
    WHERE actor_id = p.actor_id AND operacao = 'registar_fotografia'
      AND idempotency_key = p.idempotency_key;
    IF v_existing IS DISTINCT FROM p.photo_id THEN
      RAISE EXCEPTION 'Conflito de idempotência da fotografia' USING ERRCODE = '23514';
    END IF;
  END IF;

  INSERT INTO private.fkt_document_events (
    workspace_id, document_id, version_id, actor_id, event_type, event_data
  ) VALUES (
    p.workspace_id, v_document_id, _version_id, p.actor_id, 'document_linked',
    jsonb_build_object('source_module', 'obras', 'source_entity_type', 'obras_fotos', 'photo_id', p.photo_id)
  );

  RETURN p.photo_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_vault_finish_works_photo_scan(
  uuid,uuid,text,text,text,text,text,text
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_vault_finish_works_photo_scan(
  uuid,uuid,text,text,text,text,text,text
) TO service_role;

COMMENT ON TABLE private.fkt_works_photo_uploads IS
  'Contexto privado de fotografias Works em quarentena; só a finalização antimalware pode criar obras_fotos.';
COMMENT ON FUNCTION public.fkt_vault_finish_works_photo_scan(uuid,uuid,text,text,text,text,text,text) IS
  'Finaliza a versão limpa e associa a fotografia Works numa transacção, revalidando permissões e contexto. Apenas service_role.';

COMMIT;

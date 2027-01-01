BEGIN;

CREATE OR REPLACE FUNCTION public.fkt_vault_resolve_lex_download_integrity(
  _actor_id uuid,
  _workspace_id uuid,
  _process_id uuid,
  _document_id uuid
)
RETURNS TABLE (
  document_id uuid,
  storage_bucket text,
  storage_path text,
  original_name text,
  detected_mime_type text,
  byte_size bigint,
  checksum_sha256 text,
  scan_sha256 text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF _actor_id IS NULL OR _workspace_id IS NULL OR _process_id IS NULL OR _document_id IS NULL THEN
    RAISE EXCEPTION 'Acesso documental não autorizado' USING ERRCODE = '42501';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', _actor_id::text, true);

  IF NOT private.workspace_can_read(_workspace_id)
     OR NOT private.workspace_module_is_active(_workspace_id, 'juridico')
     OR NOT EXISTS (
       SELECT 1 FROM public.juridico_processos p
       WHERE p.id = _process_id AND p.workspace_id = _workspace_id
     ) THEN
    RAISE EXCEPTION 'Acesso documental não autorizado' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT d.id, v.storage_bucket, v.storage_path, v.original_name,
         v.detected_mime_type, v.byte_size, v.checksum_sha256, v.scan_sha256
  FROM public.juridico_documentos jd
  JOIN private.fkt_documents d
    ON d.id = jd.id AND d.workspace_id = jd.workspace_id
  JOIN private.fkt_document_versions v
    ON v.document_id = d.id
   AND v.workspace_id = d.workspace_id
   AND v.version_number = jd.versao
  WHERE jd.id = _document_id
    AND jd.processo_id = _process_id
    AND jd.workspace_id = _workspace_id
    AND jd.ficheiro_url = v.storage_path
    AND d.archived_at IS NULL
    AND v.security_status = 'clean'
    AND v.storage_bucket = 'documentos'
    AND v.checksum_sha256 ~ '^[0-9a-f]{64}$'
    AND v.scan_sha256 = v.checksum_sha256
    AND EXISTS (
      SELECT 1 FROM storage.buckets b
      WHERE b.id = v.storage_bucket AND b.public IS FALSE
    );

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Documento indisponível ou sem integridade confirmada'
      USING ERRCODE = 'P0002';
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fkt_vault_record_lex_download(
  _actor_id uuid,
  _workspace_id uuid,
  _process_id uuid,
  _document_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE v_version_id uuid;
BEGIN
  IF _actor_id IS NULL OR _workspace_id IS NULL OR _process_id IS NULL OR _document_id IS NULL THEN
    RAISE EXCEPTION 'Acesso documental não autorizado' USING ERRCODE = '42501';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', _actor_id::text, true);

  IF NOT private.workspace_can_read(_workspace_id)
     OR NOT private.workspace_module_is_active(_workspace_id, 'juridico') THEN
    RAISE EXCEPTION 'Acesso documental não autorizado' USING ERRCODE = '42501';
  END IF;

  SELECT v.id INTO v_version_id
  FROM public.juridico_documentos jd
  JOIN private.fkt_documents d
    ON d.id = jd.id AND d.workspace_id = jd.workspace_id
  JOIN private.fkt_document_versions v
    ON v.document_id = d.id
   AND v.workspace_id = d.workspace_id
   AND v.version_number = jd.versao
  WHERE jd.id = _document_id
    AND jd.processo_id = _process_id
    AND jd.workspace_id = _workspace_id
    AND jd.ficheiro_url = v.storage_path
    AND d.archived_at IS NULL
    AND v.security_status = 'clean'
    AND v.storage_bucket = 'documentos'
    AND v.checksum_sha256 ~ '^[0-9a-f]{64}

  IF v_version_id IS NULL THEN
    RAISE EXCEPTION 'Documento indisponível' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO private.fkt_document_events (
    workspace_id, document_id, version_id, actor_id, event_type, event_data
  ) VALUES (
    _workspace_id, _document_id, v_version_id, _actor_id,
    'document_downloaded',
    jsonb_build_object('source_module', 'juridico', 'process_id', _process_id,
      'delivery', 'authenticated_edge_stream')
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_vault_resolve_lex_download_integrity(uuid,uuid,uuid,uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fkt_vault_record_lex_download(uuid,uuid,uuid,uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_vault_resolve_lex_download_integrity(uuid,uuid,uuid,uuid)
  TO service_role;
GRANT EXECUTE ON FUNCTION public.fkt_vault_record_lex_download(uuid,uuid,uuid,uuid)
  TO service_role;

COMMENT ON FUNCTION public.fkt_vault_resolve_lex_download_integrity(uuid,uuid,uuid,uuid) IS
  'Resolve documento Lex associado ao processo e ao workspace do actor, exige módulo activo, versão clean e hashes coincidentes; apenas service_role através da Edge Function.';
COMMENT ON FUNCTION public.fkt_vault_record_lex_download(uuid,uuid,uuid,uuid) IS
  'Regista a descarga Lex apenas após validação de bytes pela Edge Function; autorização e associação ao processo são revalidadas.';

COMMIT;

    AND v.scan_sha256 = v.checksum_sha256
    AND EXISTS (
      SELECT 1 FROM storage.buckets b
      WHERE b.id = v.storage_bucket AND b.public IS FALSE
    );

  IF v_version_id IS NULL THEN
    RAISE EXCEPTION 'Documento indisponível' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO private.fkt_document_events (
    workspace_id, document_id, version_id, actor_id, event_type, event_data
  ) VALUES (
    _workspace_id, _document_id, v_version_id, _actor_id,
    'document_downloaded',
    jsonb_build_object('source_module', 'juridico', 'process_id', _process_id,
      'delivery', 'authenticated_edge_stream')
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_vault_resolve_lex_download_integrity(uuid,uuid,uuid,uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fkt_vault_record_lex_download(uuid,uuid,uuid,uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_vault_resolve_lex_download_integrity(uuid,uuid,uuid,uuid)
  TO service_role;
GRANT EXECUTE ON FUNCTION public.fkt_vault_record_lex_download(uuid,uuid,uuid,uuid)
  TO service_role;

COMMENT ON FUNCTION public.fkt_vault_resolve_lex_download_integrity(uuid,uuid,uuid,uuid) IS
  'Resolve documento Lex associado ao processo e ao workspace do actor, exige módulo activo, versão clean e hashes coincidentes; apenas service_role através da Edge Function.';
COMMENT ON FUNCTION public.fkt_vault_record_lex_download(uuid,uuid,uuid,uuid) IS
  'Regista a descarga Lex apenas após validação de bytes pela Edge Function; autorização e associação ao processo são revalidadas.';

COMMIT;

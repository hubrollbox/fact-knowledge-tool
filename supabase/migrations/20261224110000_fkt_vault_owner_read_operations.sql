BEGIN;

-- Read operations are exposed only through a trusted Edge Function using
-- service_role. Browser clients never receive Storage bucket/path values.
CREATE OR REPLACE FUNCTION public.fkt_vault_list_owner_documents(
  _actor_id uuid,
  _workspace_id uuid
)
RETURNS TABLE (
  document_id uuid,
  title text,
  category text,
  description text,
  created_at timestamptz,
  updated_at timestamptz,
  version_id uuid,
  version_number integer,
  original_name text,
  detected_mime_type text,
  byte_size bigint,
  uploaded_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF _actor_id IS NULL OR _workspace_id IS NULL
     OR NOT public.workspace_is_owner(_workspace_id, _actor_id) THEN
    RAISE EXCEPTION 'Acesso documental não autorizado' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    d.id,
    d.title,
    d.category,
    d.description,
    d.created_at,
    d.updated_at,
    v.id,
    v.version_number,
    v.original_name,
    v.detected_mime_type,
    v.byte_size,
    v.uploaded_at
  FROM private.fkt_documents d
  JOIN LATERAL (
    SELECT
      dv.id,
      dv.version_number,
      dv.original_name,
      dv.detected_mime_type,
      dv.byte_size,
      dv.uploaded_at,
      dv.security_status,
      dv.storage_bucket
    FROM private.fkt_document_versions dv
    WHERE dv.document_id = d.id
      AND dv.workspace_id = d.workspace_id
    ORDER BY dv.version_number DESC
    LIMIT 1
  ) v ON v.security_status = 'clean'
    AND v.storage_bucket <> 'fkt-vault-quarantine'
    AND EXISTS (
      SELECT 1 FROM storage.buckets b
      WHERE b.id = v.storage_bucket AND b.public IS FALSE
    )
  WHERE d.workspace_id = _workspace_id
    AND d.archived_at IS NULL
  ORDER BY d.updated_at DESC, d.id
  LIMIT 200;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fkt_vault_resolve_owner_download(
  _actor_id uuid,
  _workspace_id uuid,
  _document_id uuid,
  _version_id uuid
)
RETURNS TABLE (
  document_id uuid,
  version_id uuid,
  storage_bucket text,
  storage_path text,
  original_name text,
  detected_mime_type text,
  byte_size bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_document_id uuid;
  v_version_id uuid;
  v_bucket text;
  v_path text;
  v_name text;
  v_mime text;
  v_size bigint;
BEGIN
  IF _actor_id IS NULL OR _workspace_id IS NULL
     OR _document_id IS NULL OR _version_id IS NULL
     OR NOT public.workspace_is_owner(_workspace_id, _actor_id) THEN
    RAISE EXCEPTION 'Acesso documental não autorizado' USING ERRCODE = '42501';
  END IF;

  SELECT d.id, v.id, v.storage_bucket, v.storage_path,
         v.original_name, v.detected_mime_type, v.byte_size
  INTO v_document_id, v_version_id, v_bucket, v_path, v_name, v_mime, v_size
  FROM private.fkt_documents d
  JOIN private.fkt_document_versions v
    ON v.document_id = d.id
   AND v.workspace_id = d.workspace_id
  WHERE d.id = _document_id
    AND d.workspace_id = _workspace_id
    AND d.archived_at IS NULL
    AND v.id = _version_id
    AND v.id = (
      SELECT latest.id
      FROM private.fkt_document_versions latest
      WHERE latest.document_id = d.id
        AND latest.workspace_id = d.workspace_id
      ORDER BY latest.version_number DESC
      LIMIT 1
    )
    AND v.security_status = 'clean'
    AND v.storage_bucket <> 'fkt-vault-quarantine'
    AND EXISTS (
      SELECT 1 FROM storage.buckets b
      WHERE b.id = v.storage_bucket AND b.public IS FALSE
    );

  IF v_document_id IS NULL OR v_bucket IS NULL OR v_path IS NULL THEN
    RAISE EXCEPTION 'Documento indisponível' USING ERRCODE = 'P0002';
  END IF;

  RETURN QUERY SELECT v_document_id, v_version_id, v_bucket, v_path, v_name, v_mime, v_size;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_vault_list_owner_documents(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
CREATE OR REPLACE FUNCTION public.fkt_vault_record_owner_download(
  _actor_id uuid,
  _workspace_id uuid,
  _document_id uuid,
  _version_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF _actor_id IS NULL OR _workspace_id IS NULL
     OR _document_id IS NULL OR _version_id IS NULL
     OR NOT public.workspace_is_owner(_workspace_id, _actor_id) THEN
    RAISE EXCEPTION 'Acesso documental não autorizado' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM private.fkt_documents d
    JOIN private.fkt_document_versions v
      ON v.document_id = d.id AND v.workspace_id = d.workspace_id
    WHERE d.id = _document_id
      AND d.workspace_id = _workspace_id
      AND d.archived_at IS NULL
      AND v.id = _version_id
      AND v.id = (
        SELECT latest.id
        FROM private.fkt_document_versions latest
        WHERE latest.document_id = d.id
          AND latest.workspace_id = d.workspace_id
        ORDER BY latest.version_number DESC
        LIMIT 1
      )
      AND v.security_status = 'clean'
      AND v.storage_bucket <> 'fkt-vault-quarantine'
      AND EXISTS (
        SELECT 1 FROM storage.buckets b
        WHERE b.id = v.storage_bucket AND b.public IS FALSE
      )
  ) THEN
    RAISE EXCEPTION 'Documento indisponível' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO private.fkt_document_events (
    workspace_id, document_id, version_id, actor_id, event_type, event_data
  ) VALUES (
    _workspace_id, _document_id, _version_id, _actor_id,
    'document_downloaded',
    jsonb_build_object('delivery', 'authenticated_edge_stream')
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_vault_resolve_owner_download(uuid, uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fkt_vault_record_owner_download(uuid, uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_vault_list_owner_documents(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.fkt_vault_resolve_owner_download(uuid, uuid, uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.fkt_vault_record_owner_download(uuid, uuid, uuid, uuid) TO service_role;

COMMENT ON FUNCTION public.fkt_vault_list_owner_documents(uuid, uuid) IS
  'Lista metadados e a última versão clean do Cofre para o Owner; apenas service_role através de Edge Function.';
COMMENT ON FUNCTION public.fkt_vault_resolve_owner_download(uuid, uuid, uuid, uuid) IS
  'Resolve o objecto para download do Cofre apenas para o Owner e versões clean; devolve path somente a service_role.';
COMMENT ON FUNCTION public.fkt_vault_record_owner_download(uuid, uuid, uuid, uuid) IS
  'Regista o download apenas depois de o objecto ter sido obtido pelo serviço autenticado; apenas service_role.';

COMMIT;

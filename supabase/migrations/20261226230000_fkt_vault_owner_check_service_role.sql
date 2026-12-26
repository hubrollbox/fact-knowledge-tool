BEGIN;

-- The read Edge Function validates the JWT and passes the verified actor id.
-- service_role has no auth.uid(), so workspace_is_owner() cannot be used here.
CREATE OR REPLACE FUNCTION private.fkt_vault_actor_is_workspace_owner(
  _workspace_id uuid,
  _actor_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspaces w
    WHERE w.id = _workspace_id
      AND w.user_id = _actor_id
  );
$function$;

REVOKE ALL ON FUNCTION private.fkt_vault_actor_is_workspace_owner(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.fkt_vault_actor_is_workspace_owner(uuid, uuid)
  TO service_role;

CREATE OR REPLACE FUNCTION public.fkt_vault_list_owner_documents(
  _actor_id uuid,
  _workspace_id uuid
)
RETURNS TABLE (
  document_id uuid, title text, category text, description text,
  created_at timestamptz, updated_at timestamptz, version_id uuid,
  version_number integer, original_name text, detected_mime_type text,
  byte_size bigint, uploaded_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF _actor_id IS NULL OR _workspace_id IS NULL
     OR NOT private.fkt_vault_actor_is_workspace_owner(_workspace_id, _actor_id) THEN
    RAISE EXCEPTION 'Acesso documental não autorizado' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  WITH visible_documents AS (
    SELECT d.id, d.workspace_id, d.title, d.category, d.description,
           d.created_at, d.updated_at
    FROM private.fkt_documents d
    JOIN LATERAL (
      SELECT dv.security_status, dv.storage_bucket
      FROM private.fkt_document_versions dv
      WHERE dv.document_id = d.id AND dv.workspace_id = d.workspace_id
      ORDER BY dv.version_number DESC
      LIMIT 1
    ) latest ON latest.security_status = 'clean'
      AND latest.storage_bucket <> 'fkt-vault-quarantine'
      AND EXISTS (
        SELECT 1 FROM storage.buckets b
        WHERE b.id = latest.storage_bucket AND b.public IS FALSE
      )
    WHERE d.workspace_id = _workspace_id AND d.archived_at IS NULL
    ORDER BY d.updated_at DESC, d.id
    LIMIT 200
  )
  SELECT d.id, d.title, d.category, d.description, d.created_at, d.updated_at,
         v.id, v.version_number, v.original_name, v.detected_mime_type,
         v.byte_size, v.uploaded_at
  FROM visible_documents d
  JOIN private.fkt_document_versions v
    ON v.document_id = d.id AND v.workspace_id = d.workspace_id
  WHERE v.security_status = 'clean'
    AND v.storage_bucket <> 'fkt-vault-quarantine'
    AND EXISTS (
      SELECT 1 FROM storage.buckets b
      WHERE b.id = v.storage_bucket AND b.public IS FALSE
    )
  ORDER BY d.updated_at DESC, d.id, v.version_number DESC;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fkt_vault_resolve_owner_download_integrity(
  _actor_id uuid, _workspace_id uuid, _document_id uuid, _version_id uuid
)
RETURNS TABLE (
  document_id uuid, version_id uuid, storage_bucket text, storage_path text,
  original_name text, detected_mime_type text, byte_size bigint,
  checksum_sha256 text, scan_sha256 text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF _actor_id IS NULL OR _workspace_id IS NULL
     OR _document_id IS NULL OR _version_id IS NULL
     OR NOT private.fkt_vault_actor_is_workspace_owner(_workspace_id, _actor_id) THEN
    RAISE EXCEPTION 'Acesso documental não autorizado' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT d.id, v.id, v.storage_bucket, v.storage_path,
         v.original_name, v.detected_mime_type, v.byte_size,
         v.checksum_sha256, v.scan_sha256
  FROM private.fkt_documents d
  JOIN private.fkt_document_versions v
    ON v.document_id = d.id AND v.workspace_id = d.workspace_id
  WHERE d.id = _document_id AND d.workspace_id = _workspace_id
    AND d.archived_at IS NULL AND v.id = _version_id
    AND v.security_status = 'clean'
    AND v.checksum_sha256 ~ '^[0-9a-f]{64}$'
    AND v.scan_sha256 = v.checksum_sha256
    AND v.storage_bucket <> 'fkt-vault-quarantine'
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

CREATE OR REPLACE FUNCTION public.fkt_vault_record_owner_download(
  _actor_id uuid, _workspace_id uuid, _document_id uuid, _version_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF _actor_id IS NULL OR _workspace_id IS NULL
     OR _document_id IS NULL OR _version_id IS NULL
     OR NOT private.fkt_vault_actor_is_workspace_owner(_workspace_id, _actor_id) THEN
    RAISE EXCEPTION 'Acesso documental não autorizado' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM private.fkt_documents d
    JOIN private.fkt_document_versions v
      ON v.document_id = d.id AND v.workspace_id = d.workspace_id
    WHERE d.id = _document_id AND d.workspace_id = _workspace_id
      AND d.archived_at IS NULL AND v.id = _version_id
      AND v.security_status = 'clean'
      AND v.checksum_sha256 ~ '^[0-9a-f]{64}$'
      AND v.scan_sha256 = v.checksum_sha256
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

REVOKE ALL ON FUNCTION public.fkt_vault_list_owner_documents(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fkt_vault_resolve_owner_download_integrity(uuid, uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fkt_vault_record_owner_download(uuid, uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_vault_list_owner_documents(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.fkt_vault_resolve_owner_download_integrity(uuid, uuid, uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.fkt_vault_record_owner_download(uuid, uuid, uuid, uuid) TO service_role;

COMMENT ON FUNCTION private.fkt_vault_actor_is_workspace_owner(uuid, uuid) IS
  'Compara explicitamente o actor autenticado, previamente validado pela Edge Function, com o Owner do workspace; não depende de auth.uid() em chamadas service_role.';
COMMIT;
BEGIN;

-- Register an already-uploaded quarantine object as a pending Works document.
-- The Edge Function must authenticate the user and upload bytes to the private
-- quarantine bucket first. This RPC rechecks actor/workspace/module/action and
-- object metadata; it never marks a file clean or exposes its bytes.
CREATE OR REPLACE FUNCTION public.fkt_vault_register_works_quarantine_upload(
  _actor_id uuid,
  _action_id uuid,
  _document_id uuid,
  _version_id uuid,
  _storage_path text,
  _original_name text,
  _detected_mime_type text,
  _byte_size bigint,
  _checksum_sha256 text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_workspace_id uuid;
  v_obra_id uuid;
  v_attachment_id uuid;
  v_expected_path text;
  v_storage_size bigint;
  v_storage_mime text;
BEGIN
  IF _actor_id IS NULL OR _action_id IS NULL OR _document_id IS NULL
     OR _version_id IS NULL OR _storage_path IS NULL THEN
    RAISE EXCEPTION 'Identificadores do upload inválidos' USING ERRCODE = '22023';
  END IF;

  IF _original_name IS NULL OR char_length(btrim(_original_name)) NOT BETWEEN 1 AND 255
     OR _detected_mime_type IS NULL OR _detected_mime_type NOT IN (
       'application/pdf',
       'image/jpeg',
       'image/png',
       'image/webp',
       'text/plain',
       'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
       'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
       'application/vnd.openxmlformats-officedocument.presentationml.presentation'
     )
     OR _byte_size IS NULL OR _byte_size NOT BETWEEN 1 AND 26214400
     OR _checksum_sha256 IS NULL OR _checksum_sha256 !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Metadados do ficheiro inválidos' USING ERRCODE = '22023';
  END IF;

  SELECT a.workspace_id, a.obra_id
    INTO v_workspace_id, v_obra_id
  FROM public.obras_acoes a
  WHERE a.id = _action_id
  FOR KEY SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Acção Works não encontrada' USING ERRCODE = 'P0002';
  END IF;

  IF NOT (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = v_workspace_id AND w.user_id = _actor_id
    )
    OR EXISTS (
      SELECT 1 FROM public.workspace_members wm
      WHERE wm.workspace_id = v_workspace_id
        AND wm.user_id = _actor_id
        AND wm.role = 'editor'
    )
    OR EXISTS (
      SELECT 1 FROM public.fkt_global_admins ga
      WHERE ga.user_id = _actor_id
    )
  ) THEN
    RAISE EXCEPTION 'Sem permissões para anexar ficheiros a esta acção' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.workspace_modules wm
    WHERE wm.workspace_id = v_workspace_id
      AND wm.module_slug = 'obras'
      AND wm.is_active = true
  ) THEN
    RAISE EXCEPTION 'O módulo Works não está activo neste workspace' USING ERRCODE = '42501';
  END IF;

  v_expected_path := v_workspace_id::text || '/' || v_obra_id::text || '/'
    || _document_id::text || '/' || _version_id::text || '/';
  IF left(_storage_path, char_length(v_expected_path)) <> v_expected_path
     OR char_length(_storage_path) > 1024
     OR position('..' in _storage_path) > 0 THEN
    RAISE EXCEPTION 'Caminho de quarentena inválido' USING ERRCODE = '22023';
  END IF;

  SELECT (o.metadata->>'size')::bigint, o.metadata->>'mimetype'
    INTO v_storage_size, v_storage_mime
  FROM storage.objects o
  WHERE o.bucket_id = 'fkt-vault-quarantine'
    AND o.name = _storage_path;

  IF NOT FOUND OR v_storage_size IS DISTINCT FROM _byte_size
     OR v_storage_mime IS DISTINCT FROM _detected_mime_type THEN
    RAISE EXCEPTION 'O objecto de quarentena não corresponde aos metadados validados' USING ERRCODE = '23514';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', _actor_id::text, true);

  INSERT INTO private.fkt_documents (
    id, workspace_id, title, category, description,
    source_module_slug, source_entity_type, source_entity_id, created_by
  ) VALUES (
    _document_id, v_workspace_id, 'Anexo: ' || btrim(_original_name),
    'anexo', 'Anexo de uma acção Works; em quarentena até à análise antimalware.',
    'obras', 'obras_acoes', _action_id, _actor_id
  );

  INSERT INTO private.fkt_document_versions (
    id, document_id, workspace_id, version_number, storage_bucket, storage_path,
    original_name, detected_mime_type, byte_size, checksum_sha256,
    security_status, uploaded_by
  ) VALUES (
    _version_id, _document_id, v_workspace_id, 1, 'fkt-vault-quarantine', _storage_path,
    btrim(_original_name), _detected_mime_type, _byte_size, _checksum_sha256,
    'pending', _actor_id
  );

  INSERT INTO private.fkt_document_events (
    workspace_id, document_id, version_id, actor_id, event_type, event_data
  ) VALUES (
    v_workspace_id, _document_id, _version_id, _actor_id, 'document_created',
    jsonb_build_object('source_module', 'obras', 'source_entity_type', 'obras_acoes')
  ), (
    v_workspace_id, _document_id, _version_id, _actor_id, 'version_uploaded',
    jsonb_build_object('security_status', 'pending', 'storage_bucket', 'fkt-vault-quarantine')
  );

  RETURN _document_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_vault_register_works_quarantine_upload(
  uuid, uuid, uuid, uuid, text, text, text, bigint, text
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_vault_register_works_quarantine_upload(
  uuid, uuid, uuid, uuid, text, text, text, bigint, text
) TO service_role;

COMMENT ON FUNCTION public.fkt_vault_register_works_quarantine_upload(
  uuid, uuid, uuid, uuid, text, text, text, bigint, text
) IS 'Regista metadados de um upload Works no Cofre com estado pending. Não analisa, promove nem disponibiliza o ficheiro. Executável apenas por service_role após validação de identidade na Edge Function.';

COMMIT;

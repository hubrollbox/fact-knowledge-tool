BEGIN;

-- Complete the clean transition and the legacy Works attachment association in
-- one PostgreSQL transaction. A failure in either write rolls both back.
CREATE OR REPLACE FUNCTION public.fkt_vault_finish_works_attachment_scan(
  _version_id uuid,
  _action_id uuid,
  _actor_id uuid,
  _scan_sha256 text,
  _detected_mime_type text,
  _engine text,
  _engine_version text,
  _signature_version text,
  _promoted_storage_bucket text,
  _promoted_storage_path text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_document_id uuid;
  v_workspace_id uuid;
  v_obra_id uuid;
  v_original_name text;
  v_mime_type text;
  v_byte_size bigint;
  v_storage_path text;
  v_attachment_id uuid;
  v_folders text[];
BEGIN
  IF _version_id IS NULL OR _action_id IS NULL OR _actor_id IS NULL THEN
    RAISE EXCEPTION 'Identificadores do anexo inválidos' USING ERRCODE = '22023';
  END IF;

  SELECT d.id, d.workspace_id, v.original_name, v.detected_mime_type,
         v.byte_size, v.storage_path
    INTO v_document_id, v_workspace_id, v_original_name, v_mime_type,
         v_byte_size, v_storage_path
  FROM private.fkt_document_versions v
  JOIN private.fkt_documents d ON d.id = v.document_id
  WHERE v.id = _version_id
    AND d.source_module_slug = 'obras'
    AND d.source_entity_type = 'obras_acoes'
    AND d.source_entity_id = _action_id
    AND d.created_by = _actor_id
  FOR UPDATE OF v;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Versão do Cofre não corresponde à acção e ao actor' USING ERRCODE = '42501';
  END IF;

  IF v_original_name IS NULL OR char_length(btrim(v_original_name)) NOT BETWEEN 1 AND 255
     OR v_mime_type IS NULL OR v_mime_type NOT IN (
       'application/pdf',
       'image/jpeg',
       'image/png',
       'image/webp',
       'text/plain',
       'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
       'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
       'application/vnd.openxmlformats-officedocument.presentationml.presentation'
     )
     OR v_byte_size IS NULL OR v_byte_size NOT BETWEEN 1 AND 26214400 THEN
    RAISE EXCEPTION 'Metadados do anexo Works inválidos' USING ERRCODE = '22023';
  END IF;

  SELECT a.workspace_id, a.obra_id
    INTO v_workspace_id, v_obra_id
  FROM public.obras_acoes a
  WHERE a.id = _action_id
    AND a.workspace_id = (
      SELECT d.workspace_id FROM private.fkt_documents d WHERE d.id = v_document_id
    )
  FOR KEY SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'A acção Works não corresponde ao documento' USING ERRCODE = '23503';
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
    RAISE EXCEPTION 'Sem permissões para concluir o anexo Works' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.workspace_modules wm
    WHERE wm.workspace_id = v_workspace_id
      AND wm.module_slug = 'obras'
      AND wm.is_active = true
  ) THEN
    RAISE EXCEPTION 'O módulo Works não está activo neste workspace' USING ERRCODE = '42501';
  END IF;

  IF _promoted_storage_bucket IS DISTINCT FROM 'obras-acoes-anexos'
     OR _promoted_storage_path IS DISTINCT FROM v_storage_path THEN
    RAISE EXCEPTION 'Destino de promoção inválido' USING ERRCODE = '22023';
  END IF;

  v_folders := storage.foldername(_promoted_storage_path);
  IF cardinality(v_folders) <> 4
     OR v_folders[1] IS DISTINCT FROM v_workspace_id::text
     OR v_folders[2] IS DISTINCT FROM v_obra_id::text
     OR v_folders[3] IS DISTINCT FROM v_document_id::text
     OR v_folders[4] IS DISTINCT FROM _version_id::text THEN
    RAISE EXCEPTION 'O ficheiro não pertence à obra e à acção indicadas' USING ERRCODE = '22023';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', _actor_id::text, true);

  PERFORM public.fkt_vault_finish_document_scan(
    _version_id,
    'clean',
    _scan_sha256,
    _detected_mime_type,
    _engine,
    _engine_version,
    _signature_version,
    _promoted_storage_bucket,
    _promoted_storage_path
  );

  INSERT INTO public.obras_documentos (
    id, workspace_id, obra_id, titulo, categoria,
    entidade_origem, identificador, notas, created_by
  ) VALUES (
    v_document_id, v_workspace_id, v_obra_id,
    'Anexo: ' || btrim(v_original_name), 'outro',
    'FKT Works', _action_id::text,
    'Ficheiro anexado a uma acção.', _actor_id
  );

  INSERT INTO public.obras_documento_versoes (
    id, documento_id, workspace_id, obra_id, numero_versao,
    storage_path, nome_ficheiro, mime_type, tamanho_bytes, uploaded_by
  ) VALUES (
    _version_id, v_document_id, v_workspace_id, v_obra_id, 1,
    _promoted_storage_path, v_original_name, v_mime_type, v_byte_size, _actor_id
  );

  INSERT INTO public.obras_acoes_anexos (
    acao_id, documento_versao_id, workspace_id, obra_id, criado_por
  ) VALUES (
    _action_id, _version_id, v_workspace_id, v_obra_id, _actor_id
  )
  RETURNING id INTO v_attachment_id;

  RETURN v_attachment_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_vault_finish_works_attachment_scan(
  uuid, uuid, uuid, text, text, text, text, text, text, text
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_vault_finish_works_attachment_scan(
  uuid, uuid, uuid, text, text, text, text, text, text, text
) TO service_role;

COMMENT ON FUNCTION public.fkt_vault_finish_works_attachment_scan(
  uuid, uuid, uuid, text, text, text, text, text, text, text
) IS 'Conclui uma análise limpa e cria o registo de anexo Works na mesma transacção. Se qualquer escrita falhar, a versão não fica clean sem associação. Apenas service_role.';

COMMIT;

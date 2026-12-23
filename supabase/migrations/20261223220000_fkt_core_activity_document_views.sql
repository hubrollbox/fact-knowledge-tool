-- Count an actual, authorised opening of a clean FKT Cofre document as Core activity.
-- The caller invokes this only after the server has successfully returned the document bytes.
BEGIN;

CREATE OR REPLACE FUNCTION public.fkt_core_record_document_view(
  _document_id uuid,
  _version_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor_id uuid := auth.uid();
  _workspace_id uuid;
  _now timestamptz := clock_timestamp();
BEGIN
  IF _actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000';
  END IF;

  SELECT d.workspace_id
  INTO _workspace_id
  FROM private.fkt_documents d
  JOIN private.fkt_document_versions v
    ON v.document_id = d.id
   AND v.workspace_id = d.workspace_id
  WHERE d.id = _document_id
    AND v.id = _version_id
    AND d.archived_at IS NULL
    AND v.security_status = 'clean';

  IF _workspace_id IS NULL THEN
    RAISE EXCEPTION 'Documento ou versão indisponível' USING ERRCODE = 'P0002';
  END IF;

  IF NOT private.workspace_can_read(_workspace_id) THEN
    RAISE EXCEPTION 'Workspace access denied' USING ERRCODE = '42501';
  END IF;

  INSERT INTO private.fkt_document_events (
    workspace_id, document_id, version_id, actor_id, event_type, event_data
  ) VALUES (
    _workspace_id, _document_id, _version_id, _actor_id, 'document_viewed',
    jsonb_build_object('source', 'successful_document_open')
  );

  -- Global Admin inspection is auditable but is not customer activity.
  IF NOT private.is_fkt_global_admin() THEN
    INSERT INTO private.workspace_core_activity_state AS activity_state (
      workspace_id, last_functional_activity_at, access_baseline_at,
      created_at, updated_at
    ) VALUES (
      _workspace_id, _now, _now, _now, _now
    )
    ON CONFLICT (workspace_id) DO UPDATE
      SET last_functional_activity_at = GREATEST(
            COALESCE(activity_state.last_functional_activity_at, '-infinity'::timestamptz),
            EXCLUDED.last_functional_activity_at
          ),
          updated_at = EXCLUDED.updated_at;
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_core_record_document_view(uuid, uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fkt_core_record_document_view(uuid, uuid)
  TO authenticated;

COMMENT ON FUNCTION public.fkt_core_record_document_view(uuid, uuid) IS
  'Regista a abertura efectiva de uma versão limpa do FKT Cofre. Deve ser chamada pelo servidor apenas depois de a leitura/download autorizado ter sido concluído; valida documento, versão e workspace.';

COMMIT;

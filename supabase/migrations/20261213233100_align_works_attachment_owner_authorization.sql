-- Align both Works action-attachment authorization layers with the Core contract.
-- Workspace ownership comes only from workspaces.user_id. Legacy membership
-- owner/admin values must never grant authority. Preserve function ACLs.
DO $migration$
DECLARE
  v_rpc text;
  v_guard text;
  v_rpc_legacy text := 'wm.role IN (''owner'', ''__legacy_admin_disabled__'', ''editor'')';
  v_guard_legacy text := 'wm.role IN (''owner'', ''editor'')';
BEGIN
  SELECT pg_get_functiondef(
    'public.create_obras_acao_anexo(uuid,uuid,uuid,text,text,text,bigint,uuid)'::regprocedure
  ) INTO v_rpc;

  IF position(v_rpc_legacy IN v_rpc) = 0 THEN
    RAISE EXCEPTION 'Expected legacy role clause in create_obras_acao_anexo was not found; aborting';
  END IF;

  v_rpc := replace(v_rpc, v_rpc_legacy, 'wm.role = ''editor''');
  EXECUTE v_rpc;

  SELECT pg_get_functiondef(
    'private.works_assert_active_attachment_write(uuid)'::regprocedure
  ) INTO v_guard;

  IF position(v_guard_legacy IN v_guard) = 0 THEN
    RAISE EXCEPTION 'Expected legacy role clause in works_assert_active_attachment_write was not found; aborting';
  END IF;

  v_guard := replace(v_guard, v_guard_legacy, 'wm.role = ''editor''');
  EXECUTE v_guard;
END;
$migration$;

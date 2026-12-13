-- Align the privileged Works attachment RPC with the Core ownership contract.
-- A workspace Owner is derived only from workspaces.user_id; legacy membership
-- roles must never grant authority. Preserve the existing function body and ACL.
DO $migration$
DECLARE
  v_definition text;
  v_legacy_clause text := 'wm.role IN (''owner'', ''__legacy_admin_disabled__'', ''editor'')';
BEGIN
  SELECT pg_get_functiondef(
    'public.create_obras_acao_anexo(uuid,uuid,uuid,text,text,text,bigint,uuid)'::regprocedure
  )
  INTO v_definition;

  IF position(v_legacy_clause IN v_definition) = 0 THEN
    RAISE EXCEPTION 'Expected legacy Works attachment authorization clause was not found; aborting migration';
  END IF;

  v_definition := replace(v_definition, v_legacy_clause, 'wm.role = ''editor''');
  EXECUTE v_definition;
END;
$migration$;

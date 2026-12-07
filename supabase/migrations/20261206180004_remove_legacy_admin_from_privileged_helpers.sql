-- Remove the obsolete Core role name from privileged Inspect/Works helpers.
-- Effective authorization was already bounded by the Core resolver; this
-- migration makes every downstream allow-list explicit and future-proof.
BEGIN;

DO $remove_legacy_admin_from_privileged_helpers$
DECLARE
  signature regprocedure;
  original text;
  definition text;
BEGIN
  FOREACH signature IN ARRAY ARRAY[
    'private.workspace_can_write(uuid)'::regprocedure,
    'private.inspect_can_manage_audit_templates(uuid)'::regprocedure,
    'private.inspect_is_audit_workspace_manager(uuid)'::regprocedure,
    'private.inspect_has_active_audit_assignment(uuid,text[])'::regprocedure,
    'private.inspect_validate_establishment_timezone()'::regprocedure,
    'private.obras_remover_foto_privileged(uuid,text)'::regprocedure,
    'private.inspect_assign_audit_role(uuid,uuid,text,timestamptz,timestamptz,text)'::regprocedure,
    'private.inspect_can_manage_establishment_membership(uuid,uuid,uuid,text,text)'::regprocedure
  ]
  LOOP
    original := pg_get_functiondef(signature);
    definition := original;

    definition := replace(
      definition,
      'private.workspace_role_for_current_user(_ws) IN (''owner'', ''admin'', ''editor'')',
      'private.workspace_role_for_current_user(_ws) IN (''owner'', ''editor'')'
    );
    definition := replace(
      definition,
      'private.workspace_role_for_current_user(w.id) IN (''owner'',''admin'')',
      'private.workspace_role_for_current_user(w.id) = ''owner'''
    );
    definition := replace(
      definition,
      'private.workspace_role_for_current_user(w.id) IN (''owner'',''__legacy_admin_disabled__'')',
      'private.workspace_role_for_current_user(w.id) = ''owner'''
    );
    definition := replace(
      definition,
      'private.workspace_role_for_current_user(io.workspace_id) IN (''owner'',''admin'',''editor'')',
      'private.workspace_role_for_current_user(io.workspace_id) IN (''owner'',''editor'')'
    );
    definition := replace(
      definition,
      'private.workspace_role_for_current_user(io.workspace_id) IN (''owner'',''__legacy_admin_disabled__'')',
      'private.workspace_role_for_current_user(io.workspace_id) = ''owner'''
    );
    definition := replace(
      definition,
      'private.workspace_role_for_current_user(io.workspace_id) IN (''owner'',''__legacy_admin_disabled__'',''editor'')',
      'private.workspace_role_for_current_user(io.workspace_id) IN (''owner'',''editor'')'
    );
    definition := replace(
      definition,
      'private.workspace_role_for_current_user(v_workspace_id)
           NOT IN (''owner'', ''admin'')',
      'private.workspace_role_for_current_user(v_workspace_id) <> ''owner'''
    );
    definition := replace(
      definition,
      'v_role NOT IN (''owner'', ''admin'')',
      'v_role <> ''owner'''
    );
    definition := replace(
      definition,
      '_target_core_role NOT IN (''owner'',''admin'',''editor'')',
      '_target_core_role NOT IN (''owner'',''editor'')'
    );
    definition := replace(
      definition,
      '_core_role IN (''owner'', ''admin'')',
      '_core_role = ''owner'''
    );
    definition := replace(
      definition,
      '_core_role IN (''owner'', ''__legacy_admin_disabled__'')',
      '_core_role = ''owner'''
    );
    definition := replace(
      definition,
      'Workspace owners/admins and active establishment managers may configure',
      'Workspace owners and active establishment managers may configure'
    );

    -- Match the generated function formatting even when PostgreSQL changes whitespace.
    definition := regexp_replace(
      definition,
      'private\\.workspace_role_for_current_user\\(v_workspace_id\\)\\s+NOT IN\\s*\\(''owner'',\\s*''__legacy_admin_disabled__''\\)',
      'private.workspace_role_for_current_user(v_workspace_id) <> ''owner''',
      'g'
    );

    IF definition <> original THEN
      EXECUTE definition;
    END IF;
  END LOOP;
END $remove_legacy_admin_from_privileged_helpers$;

COMMIT;

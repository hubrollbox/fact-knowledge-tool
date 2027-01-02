BEGIN;

-- Bind the audit actor to the caller's verified Supabase JWT.
-- The Edge Function must invoke this RPC with the end-user client, not service_role.
DROP FUNCTION IF EXISTS public.manage_core_workspace_admin_operation(uuid, uuid, text, jsonb);

ALTER TABLE private.fkt_workspace_admin_operation_audit
  ADD COLUMN IF NOT EXISTS actor_authority text NOT NULL DEFAULT 'unknown'
  CHECK (actor_authority IN ('owner', 'global_admin', 'invitee', 'unknown'));
ALTER TABLE private.fkt_workspace_admin_operation_audit
  ALTER COLUMN actor_authority DROP DEFAULT;

CREATE OR REPLACE FUNCTION public.manage_core_workspace_admin_operation(
  _workspace_id uuid,
  _action text,
  _payload jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor_id uuid;
  v_owner_id uuid;
  v_is_global boolean;
  v_invite public.workspace_invites%ROWTYPE;
  v_old jsonb;
  v_new jsonb;
  v_target_id text;
  v_email text;
  v_role text;
  v_user_id uuid;
  v_token_hash text;
  v_expires_at timestamptz;
  v_result jsonb;
BEGIN
  v_actor_id := auth.uid();

  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'É necessária uma sessão autenticada' USING ERRCODE = '42501';
  END IF;

  IF _workspace_id IS NULL OR _action IS NULL
     OR jsonb_typeof(COALESCE(_payload, '{}'::jsonb)) <> 'object' THEN
    RAISE EXCEPTION 'Parâmetros de auditoria inválidos' USING ERRCODE = '22023';
  END IF;

  SELECT w.user_id INTO v_owner_id
  FROM public.workspaces w
  WHERE w.id = _workspace_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Workspace não encontrado' USING ERRCODE = 'P0002';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.fkt_global_admins ga WHERE ga.user_id = v_actor_id
  ) INTO v_is_global;

  IF _action = 'accept' THEN
    IF NOT EXISTS (
      SELECT 1 FROM auth.users u
      WHERE u.id = v_actor_id
        AND lower(btrim(u.email)) = lower(btrim(COALESCE(_payload ->> 'actor_email', '')))
        AND u.email_confirmed_at IS NOT NULL
    ) THEN
      RAISE EXCEPTION 'A identidade e o email do destinatário não foram confirmados' USING ERRCODE = '42501';
    END IF;
    v_token_hash := _payload ->> 'token_hash';
    v_email := lower(btrim(COALESCE(_payload ->> 'actor_email', '')));
    IF v_token_hash IS NULL OR v_token_hash !~ '^[a-f0-9]{64}$' OR v_email = '' THEN
      RAISE EXCEPTION 'Convite inválido' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_invite
    FROM public.workspace_invites
    WHERE workspace_id = _workspace_id AND token_hash = v_token_hash
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Convite inválido ou já utilizado' USING ERRCODE = 'P0002';
    END IF;

    IF v_invite.status = 'accepted' AND v_invite.accepted_by = v_actor_id THEN
      RETURN jsonb_build_object('workspace_id', _workspace_id, 'accepted', true, 'idempotent', true);
    END IF;
    IF v_invite.status <> 'pending' THEN
      RAISE EXCEPTION 'Este convite já não está disponível' USING ERRCODE = 'P0002';
    END IF;
    IF v_invite.expires_at <= clock_timestamp() THEN
      v_old := to_jsonb(v_invite);
      UPDATE public.workspace_invites
      SET status = 'expired', token_hash = NULL, updated_at = clock_timestamp()
      WHERE id = v_invite.id
      RETURNING to_jsonb(workspace_invites) INTO v_new;
      INSERT INTO private.fkt_workspace_admin_operation_audit
        (actor_user_id, actor_authority, workspace_id, target_type, target_id, operation, old_data, new_data)
      VALUES (v_actor_id, 'invitee', _workspace_id, 'workspace_invite', v_invite.id::text, 'expire_on_accept', v_old - 'token_hash', v_new - 'token_hash');
      RETURN jsonb_build_object('workspace_id', NULL, 'accepted', false, 'expired', true);
    END IF;
    IF lower(btrim(v_invite.invited_email)) <> v_email THEN
      RAISE EXCEPTION 'A sessão iniciada não corresponde ao email convidado' USING ERRCODE = '42501';
    END IF;
    IF v_is_global OR v_actor_id = v_owner_id THEN
      RAISE EXCEPTION 'Esta conta não pode aceitar um convite para integrar o próprio workspace' USING ERRCODE = '42501';
    END IF;
    IF EXISTS (
      SELECT 1 FROM public.workspace_members wm
      WHERE wm.workspace_id = _workspace_id AND wm.user_id = v_actor_id
    ) THEN
      RAISE EXCEPTION 'Esta conta já pertence ao workspace' USING ERRCODE = '23505';
    END IF;

    -- A pending invitation is valid only while its issuer still has authority.
    -- The workspace owner is authoritative while they remain the current owner;
    -- a global administrator must still hold the global-admin grant at acceptance.
    IF v_invite.invited_by IS DISTINCT FROM v_owner_id
       AND NOT EXISTS (
         SELECT 1
         FROM public.fkt_global_admins ga
         WHERE ga.user_id = v_invite.invited_by
       ) THEN
      v_old := to_jsonb(v_invite);
      UPDATE public.workspace_invites
      SET status = 'revoked', token_hash = NULL, updated_at = clock_timestamp()
      WHERE id = v_invite.id
      RETURNING to_jsonb(workspace_invites) INTO v_new;

      INSERT INTO private.fkt_workspace_admin_operation_audit
        (actor_user_id, actor_authority, workspace_id, target_type, target_id, operation, old_data, new_data)
      VALUES
        (v_actor_id, 'invitee', _workspace_id, 'workspace_invite',
         v_invite.id::text, 'revoke_invite_issuer_authority_lost',
         v_old - 'token_hash', v_new - 'token_hash');

      RETURN jsonb_build_object(
        'workspace_id', NULL,
        'accepted', false,
        'revoked', true,
        'reason', 'issuer_authority_lost'
      );
    END IF;

    INSERT INTO public.workspace_members (workspace_id, user_id, role)
    VALUES (_workspace_id, v_actor_id, v_invite.role);

    v_old := to_jsonb(v_invite);
    UPDATE public.workspace_invites
    SET status = 'accepted', accepted_by = v_actor_id,
        accepted_at = clock_timestamp(), updated_at = clock_timestamp()
    WHERE id = v_invite.id
    RETURNING to_jsonb(workspace_invites) INTO v_new;

    INSERT INTO private.fkt_workspace_admin_operation_audit
      (actor_user_id, actor_authority, workspace_id, target_type, target_id, operation, old_data, new_data)
    VALUES
      (v_actor_id, 'invitee', _workspace_id, 'workspace_member', v_actor_id::text, 'accept_invite_membership_created',
       NULL, jsonb_build_object('user_id', v_actor_id, 'role', v_invite.role)),
      (v_actor_id, 'invitee', _workspace_id, 'workspace_invite', v_invite.id::text, 'accept', v_old - 'token_hash', v_new - 'token_hash');

    RETURN jsonb_build_object('workspace_id', _workspace_id, 'accepted', true);
  END IF;

  IF v_actor_id <> v_owner_id AND NOT v_is_global THEN
    RAISE EXCEPTION 'Só o titular ou o Administrador Global pode gerir membros e convites' USING ERRCODE = '42501';
  END IF;

  IF _action = 'create' THEN
    v_email := lower(btrim(COALESCE(_payload ->> 'email', '')));
    v_role := _payload ->> 'role';
    v_target_id := COALESCE(_payload ->> 'invite_id', gen_random_uuid()::text);
    v_expires_at := NULLIF(_payload ->> 'expires_at', '')::timestamptz;
    IF v_email = '' OR v_role IS NULL OR v_role NOT IN ('editor', 'viewer') OR v_expires_at IS NULL THEN
      RAISE EXCEPTION 'Email, papel ou validade inválidos' USING ERRCODE = '22023';
    END IF;

    FOR v_invite IN
      SELECT * FROM public.workspace_invites
      WHERE workspace_id = _workspace_id AND invited_email = v_email
        AND status IN ('pending', 'pending_delivery') AND expires_at <= clock_timestamp()
      FOR UPDATE
    LOOP
      v_old := to_jsonb(v_invite);
      UPDATE public.workspace_invites SET status = 'expired', token_hash = NULL, updated_at = clock_timestamp()
      WHERE id = v_invite.id RETURNING to_jsonb(workspace_invites) INTO v_new;
      INSERT INTO private.fkt_workspace_admin_operation_audit
        (actor_user_id, actor_authority, workspace_id, target_type, target_id, operation, old_data, new_data)
      VALUES (v_actor_id, CASE WHEN v_is_global THEN 'global_admin' ELSE 'owner' END, _workspace_id, 'workspace_invite', v_invite.id::text, 'expire_before_create', v_old - 'token_hash', v_new - 'token_hash');
    END LOOP;

    IF EXISTS (
      SELECT 1 FROM public.workspaces w JOIN auth.users u ON u.id = w.user_id
      WHERE w.id = _workspace_id AND lower(btrim(u.email)) = v_email
    ) OR EXISTS (
      SELECT 1 FROM public.workspace_members wm JOIN auth.users u ON u.id = wm.user_id
      WHERE wm.workspace_id = _workspace_id AND lower(btrim(u.email)) = v_email
    ) THEN
      RAISE EXCEPTION 'Este endereço já pertence a um membro do workspace' USING ERRCODE = '23505';
    END IF;

    INSERT INTO public.workspace_invites
      (id, workspace_id, invited_email, role, invited_by, status, expires_at)
    VALUES (v_target_id::uuid, _workspace_id, v_email, v_role, v_actor_id, 'pending_delivery', v_expires_at)
    RETURNING to_jsonb(workspace_invites) INTO v_new;
    INSERT INTO private.fkt_workspace_admin_operation_audit
      (actor_user_id, actor_authority, workspace_id, target_type, target_id, operation, old_data, new_data)
    VALUES (v_actor_id, CASE WHEN v_is_global THEN 'global_admin' ELSE 'owner' END, _workspace_id, 'workspace_invite', v_target_id, 'create_pending_delivery', NULL, v_new - 'token_hash');
    RETURN jsonb_build_object('id', v_target_id, 'status', 'pending_delivery');
  END IF;

  IF _action IN ('activate', 'resend', 'delivery_failed', 'expire') THEN
    v_target_id := _payload ->> 'invite_id';
    SELECT * INTO v_invite FROM public.workspace_invites
    WHERE id = v_target_id::uuid AND workspace_id = _workspace_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Convite não encontrado' USING ERRCODE = 'P0002'; END IF;
    v_old := to_jsonb(v_invite);
    IF _action IN ('activate', 'resend') THEN
      v_token_hash := _payload ->> 'token_hash';
      IF v_invite.status <> 'pending_delivery' OR v_token_hash IS NULL OR v_token_hash !~ '^[a-f0-9]{64}$' THEN
        RAISE EXCEPTION 'Transição de convite inválida' USING ERRCODE = '22023';
      END IF;
      UPDATE public.workspace_invites SET token_hash = v_token_hash, status = 'pending', updated_at = clock_timestamp()
      WHERE id = v_invite.id RETURNING to_jsonb(workspace_invites) INTO v_new;
    ELSIF _action = 'delivery_failed' THEN
      IF v_invite.status <> 'pending' THEN RAISE EXCEPTION 'Transição de convite inválida' USING ERRCODE = '22023'; END IF;
      UPDATE public.workspace_invites SET status = 'pending_delivery', token_hash = NULL, updated_at = clock_timestamp()
      WHERE id = v_invite.id RETURNING to_jsonb(workspace_invites) INTO v_new;
    ELSE
      IF v_invite.status NOT IN ('pending', 'pending_delivery') THEN RAISE EXCEPTION 'Transição de convite inválida' USING ERRCODE = '22023'; END IF;
      UPDATE public.workspace_invites SET status = 'expired', token_hash = NULL, updated_at = clock_timestamp()
      WHERE id = v_invite.id RETURNING to_jsonb(workspace_invites) INTO v_new;
    END IF;
    INSERT INTO private.fkt_workspace_admin_operation_audit
      (actor_user_id, actor_authority, workspace_id, target_type, target_id, operation, old_data, new_data)
    VALUES (v_actor_id, CASE WHEN v_is_global THEN 'global_admin' ELSE 'owner' END, _workspace_id, 'workspace_invite', v_invite.id::text, _action, v_old - 'token_hash', v_new - 'token_hash');
    RETURN v_new;
  END IF;

  IF _action IN ('revoke', 'set_invite_role') THEN
    v_target_id := _payload ->> 'invite_id';
    SELECT * INTO v_invite FROM public.workspace_invites
    WHERE id = v_target_id::uuid AND workspace_id = _workspace_id
      AND status IN ('pending', 'pending_delivery')
    FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Convite não encontrado ou já não está activo' USING ERRCODE = 'P0002'; END IF;
    v_old := to_jsonb(v_invite);
    IF _action = 'revoke' THEN
      UPDATE public.workspace_invites SET status = 'revoked', token_hash = NULL, updated_at = clock_timestamp()
      WHERE id = v_invite.id RETURNING to_jsonb(workspace_invites) INTO v_new;
    ELSE
      v_role := _payload ->> 'role';
      IF v_role IS NULL OR v_role NOT IN ('editor', 'viewer') THEN RAISE EXCEPTION 'Papel inválido' USING ERRCODE = '22023'; END IF;
      UPDATE public.workspace_invites SET role = v_role, updated_at = clock_timestamp()
      WHERE id = v_invite.id RETURNING to_jsonb(workspace_invites) INTO v_new;
    END IF;
    INSERT INTO private.fkt_workspace_admin_operation_audit
      (actor_user_id, actor_authority, workspace_id, target_type, target_id, operation, old_data, new_data)
    VALUES (v_actor_id, CASE WHEN v_is_global THEN 'global_admin' ELSE 'owner' END, _workspace_id, 'workspace_invite', v_invite.id::text, _action, v_old - 'token_hash', v_new - 'token_hash');
    RETURN v_new;
  END IF;

  IF _action = 'set_member_role' THEN
    v_user_id := NULLIF(_payload ->> 'member_user_id', '')::uuid;
    v_role := _payload ->> 'role';
    IF v_user_id IS NULL OR v_user_id = v_owner_id OR v_role IS NULL OR v_role NOT IN ('editor', 'viewer')
       OR EXISTS (SELECT 1 FROM public.fkt_global_admins ga WHERE ga.user_id = v_user_id) THEN
      RAISE EXCEPTION 'Membro ou papel inválido' USING ERRCODE = '42501';
    END IF;
    SELECT to_jsonb(wm) INTO v_old FROM public.workspace_members wm
    WHERE wm.workspace_id = _workspace_id AND wm.user_id = v_user_id AND wm.role IN ('editor', 'viewer')
    FOR UPDATE;
    IF v_old IS NULL THEN RAISE EXCEPTION 'Membro não encontrado ou com papel não editável' USING ERRCODE = 'P0002'; END IF;
    UPDATE public.workspace_members SET role = v_role
    WHERE workspace_id = _workspace_id AND user_id = v_user_id
    RETURNING to_jsonb(workspace_members) INTO v_new;
    INSERT INTO private.fkt_workspace_admin_operation_audit
      (actor_user_id, actor_authority, workspace_id, target_type, target_id, operation, old_data, new_data)
    VALUES (v_actor_id, CASE WHEN v_is_global THEN 'global_admin' ELSE 'owner' END, _workspace_id, 'workspace_member', v_user_id::text, 'set_member_role', v_old - 'token_hash', v_new - 'token_hash');
    RETURN v_new;
  END IF;

  IF _action = 'remove_member' THEN
    v_user_id := NULLIF(_payload ->> 'member_user_id', '')::uuid;
    IF v_user_id IS NULL OR v_user_id = v_owner_id
       OR EXISTS (SELECT 1 FROM public.fkt_global_admins ga WHERE ga.user_id = v_user_id) THEN
      RAISE EXCEPTION 'Membro não removível' USING ERRCODE = '42501';
    END IF;
    DELETE FROM public.workspace_members wm
    WHERE wm.workspace_id = _workspace_id AND wm.user_id = v_user_id AND wm.role IN ('editor', 'viewer')
    RETURNING to_jsonb(wm) INTO v_old;
    IF v_old IS NULL THEN RAISE EXCEPTION 'Membro não encontrado ou com papel não removível' USING ERRCODE = 'P0002'; END IF;
    INSERT INTO private.fkt_workspace_admin_operation_audit
      (actor_user_id, actor_authority, workspace_id, target_type, target_id, operation, old_data, new_data)
    VALUES (v_actor_id, CASE WHEN v_is_global THEN 'global_admin' ELSE 'owner' END, _workspace_id, 'workspace_member', v_user_id::text, 'remove_member', v_old, NULL);
    RETURN jsonb_build_object('user_id', v_user_id, 'removed', true);
  END IF;

  RAISE EXCEPTION 'Operação de administração não suportada' USING ERRCODE = '22023';
END;
$function$;

REVOKE ALL ON FUNCTION public.manage_core_workspace_admin_operation(uuid, text, jsonb)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.manage_core_workspace_admin_operation(uuid, text, jsonb)
  TO authenticated;

COMMIT;

BEGIN;

CREATE OR REPLACE FUNCTION public.accept_core_workspace_invite(
  _token_hash text,
  _actor_id uuid,
  _actor_email text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_invite public.workspace_invites%ROWTYPE;
  v_workspace_id uuid;
BEGIN
  IF _token_hash IS NULL OR _token_hash !~ '^[a-f0-9]{64}$'
     OR _actor_id IS NULL
     OR _actor_email IS NULL
     OR length(btrim(_actor_email)) = 0 THEN
    RAISE EXCEPTION 'Convite inválido' USING ERRCODE = '22023';
  END IF;

  SELECT *
    INTO v_invite
  FROM public.workspace_invites
  WHERE token_hash = _token_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Convite inválido ou já utilizado' USING ERRCODE = 'P0002';
  END IF;

  IF v_invite.status = 'accepted' AND v_invite.accepted_by = _actor_id THEN
    RETURN v_invite.workspace_id;
  END IF;

  IF v_invite.status <> 'pending' THEN
    RAISE EXCEPTION 'Este convite já não está disponível' USING ERRCODE = 'P0002';
  END IF;

  IF v_invite.expires_at <= clock_timestamp() THEN
    UPDATE public.workspace_invites
       SET status = 'expired', updated_at = clock_timestamp()
     WHERE id = v_invite.id;
    RETURN NULL;
  END IF;

  IF lower(btrim(_actor_email)) <> v_invite.invited_email THEN
    RAISE EXCEPTION 'A sessão iniciada não corresponde ao email convidado' USING ERRCODE = '42501';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.fkt_global_admins ga WHERE ga.user_id = _actor_id
  ) THEN
    RAISE EXCEPTION 'A conta de Administrador Global não pode integrar workspaces de clientes'
      USING ERRCODE = '42501';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.workspaces w
    WHERE w.id = v_invite.workspace_id
      AND w.user_id = _actor_id
  ) THEN
    RAISE EXCEPTION 'Esta conta já tem um papel incompatível com a aceitação de um convite'
      USING ERRCODE = '42501';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.workspace_members wm
    WHERE wm.workspace_id = v_invite.workspace_id
      AND wm.user_id = _actor_id
  ) THEN
    RAISE EXCEPTION 'Esta conta já pertence ao workspace'
      USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.workspace_members (workspace_id, user_id, role)
  VALUES (v_invite.workspace_id, _actor_id, v_invite.role)
  ON CONFLICT (workspace_id, user_id) DO NOTHING;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Esta conta já pertence ao workspace'
      USING ERRCODE = '23505';
  END IF;

  UPDATE public.workspace_invites
     SET status = 'accepted',
         accepted_by = _actor_id,
         accepted_at = clock_timestamp(),
         updated_at = clock_timestamp()
   WHERE id = v_invite.id;

  RETURN v_invite.workspace_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.accept_core_workspace_invite(text, uuid, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.accept_core_workspace_invite(text, uuid, text)
  TO service_role;

COMMIT;

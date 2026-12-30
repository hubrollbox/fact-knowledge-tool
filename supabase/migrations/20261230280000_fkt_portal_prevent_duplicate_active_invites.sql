BEGIN;

CREATE OR REPLACE FUNCTION public.create_fkt_portal_invitation(
  _workspace_id uuid,
  _email text,
  _expires_at timestamptz DEFAULT (clock_timestamp() + interval '7 days')
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_email text := lower(btrim(coalesce(_email,'')));
  v_owner uuid;
  v_existing_user uuid;
  v_token text;
  v_invitation_id uuid;
BEGIN
  IF v_actor IS NULL OR _workspace_id IS NULL
     OR v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
     OR _expires_at IS NULL OR _expires_at <= clock_timestamp()
     OR _expires_at > clock_timestamp() + interval '30 days' THEN
    RAISE EXCEPTION 'Parâmetros do convite inválidos' USING ERRCODE = '22023';
  END IF;

  SELECT w.user_id INTO v_owner
  FROM public.workspaces w
  WHERE w.id = _workspace_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Workspace não encontrado' USING ERRCODE = 'P0002'; END IF;
  IF v_actor <> v_owner THEN
    RAISE EXCEPTION 'Só o titular do workspace pode convidar utilizadores do portal' USING ERRCODE = '42501';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.workspace_members wm
    JOIN auth.users u ON u.id=wm.user_id
    WHERE wm.workspace_id=_workspace_id AND lower(btrim(u.email))=v_email
  ) OR EXISTS (
    SELECT 1 FROM public.workspaces w
    JOIN auth.users u ON u.id=w.user_id
    WHERE w.id=_workspace_id AND lower(btrim(u.email))=v_email
  ) THEN
    RAISE EXCEPTION 'Este endereço já pertence à equipa interna do workspace' USING ERRCODE = '23505';
  END IF;

  SELECT u.id INTO v_existing_user
  FROM auth.users u
  WHERE lower(btrim(u.email))=v_email
    AND EXISTS (SELECT 1 FROM auth.identities i WHERE i.user_id=u.id)
  LIMIT 1;

  IF v_existing_user IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.fkt_global_admins ga WHERE ga.user_id=v_existing_user
  ) THEN
    RAISE EXCEPTION 'A conta de Administrador Global não pode receber convites de portal' USING ERRCODE = '42501';
  END IF;

  IF v_existing_user IS NOT NULL AND EXISTS (
    SELECT 1 FROM private.fkt_portal_memberships m
    WHERE m.workspace_id=_workspace_id
      AND m.user_id=v_existing_user
      AND m.status='active'
  ) THEN
    RAISE EXCEPTION 'Já existe um acesso externo activo para este endereço' USING ERRCODE = '23505';
  END IF;

  UPDATE private.fkt_portal_invitations
  SET status='expired', updated_at=clock_timestamp()
  WHERE workspace_id=_workspace_id AND normalized_email=v_email
    AND status='pending' AND expires_at <= clock_timestamp();

  IF EXISTS (
    SELECT 1 FROM private.fkt_portal_invitations
    WHERE workspace_id=_workspace_id AND normalized_email=v_email AND status='pending'
  ) THEN
    RAISE EXCEPTION 'Já existe um convite pendente para este endereço' USING ERRCODE = '23505';
  END IF;

  v_token := rtrim(translate(encode(extensions.gen_random_bytes(32),'base64'),'+/','-_'),'=');
  INSERT INTO private.fkt_portal_invitations
    (workspace_id,normalized_email,token_hash,expires_at,invited_by)
  VALUES (_workspace_id,v_email,encode(extensions.digest(convert_to(v_token,'UTF8'),'sha256'),'hex'),_expires_at,v_actor)
  RETURNING id INTO v_invitation_id;

  INSERT INTO private.fkt_portal_events
    (workspace_id,invitation_id,event_type,actor_id,normalized_email)
  VALUES (_workspace_id,v_invitation_id,'invitation_created',v_actor,v_email);

  RETURN jsonb_build_object(
    'invitation_id',v_invitation_id,
    'token',v_token,
    'expires_at',_expires_at
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.create_fkt_portal_invitation(uuid,text,timestamptz) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_fkt_portal_invitation(uuid,text,timestamptz) TO authenticated;

COMMIT;

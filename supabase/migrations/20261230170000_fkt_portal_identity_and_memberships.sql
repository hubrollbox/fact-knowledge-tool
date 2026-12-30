BEGIN;

CREATE TABLE private.fkt_portal_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','revoked')),
  invited_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  accepted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  revoked_at timestamptz,
  revoked_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  revoked_reason text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT fkt_portal_membership_revocation_check CHECK (
    (status='active' AND revoked_at IS NULL AND revoked_by IS NULL AND revoked_reason IS NULL)
    OR
    (status='revoked' AND revoked_at IS NOT NULL AND revoked_by IS NOT NULL
      AND length(btrim(coalesce(revoked_reason,''))) BETWEEN 3 AND 1000)
  ),
  CONSTRAINT fkt_portal_membership_workspace_user_unique UNIQUE(workspace_id,user_id)
);
CREATE INDEX fkt_portal_memberships_user_active_idx
  ON private.fkt_portal_memberships(user_id,workspace_id)
  WHERE status='active';
ALTER TABLE private.fkt_portal_memberships ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.fkt_portal_memberships FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE private.fkt_portal_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  normalized_email text NOT NULL CHECK (
    normalized_email=lower(btrim(normalized_email))
    AND normalized_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
  ),
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','revoked','expired')),
  expires_at timestamptz NOT NULL,
  invited_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  accepted_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  accepted_at timestamptz,
  revoked_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT fkt_portal_invitation_lifecycle_check CHECK (
    (status='pending' AND accepted_by IS NULL AND accepted_at IS NULL AND revoked_by IS NULL AND revoked_at IS NULL)
    OR
    (status='accepted' AND accepted_by IS NOT NULL AND accepted_at IS NOT NULL AND revoked_by IS NULL AND revoked_at IS NULL)
    OR
    (status='revoked' AND revoked_by IS NOT NULL AND revoked_at IS NOT NULL)
    OR
    (status='expired' AND accepted_by IS NULL AND accepted_at IS NULL AND revoked_by IS NULL AND revoked_at IS NULL)
  )
);
CREATE UNIQUE INDEX fkt_portal_invitations_pending_email_idx
  ON private.fkt_portal_invitations(workspace_id,normalized_email)
  WHERE status='pending';
CREATE INDEX fkt_portal_invitations_workspace_created_idx
  ON private.fkt_portal_invitations(workspace_id,created_at DESC);
ALTER TABLE private.fkt_portal_invitations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.fkt_portal_invitations FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE private.fkt_portal_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  invitation_id uuid REFERENCES private.fkt_portal_invitations(id) ON DELETE RESTRICT,
  membership_id uuid REFERENCES private.fkt_portal_memberships(id) ON DELETE RESTRICT,
  event_type text NOT NULL CHECK (event_type IN (
    'invitation_created','invitation_accepted','invitation_revoked',
    'invitation_expired','membership_reactivated','membership_revoked'
  )),
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  target_user_id uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  normalized_email text,
  reason text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT fkt_portal_events_target_check CHECK (
    invitation_id IS NOT NULL OR membership_id IS NOT NULL
  )
);
CREATE INDEX fkt_portal_events_workspace_history_idx
  ON private.fkt_portal_events(workspace_id,created_at DESC);
ALTER TABLE private.fkt_portal_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.fkt_portal_events FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.prevent_fkt_portal_event_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  RAISE EXCEPTION 'O histórico do FKT Portal é append-only' USING ERRCODE = '42501';
END;
$function$;
REVOKE ALL ON FUNCTION private.prevent_fkt_portal_event_mutation() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER fkt_portal_events_append_only
BEFORE UPDATE OR DELETE ON private.fkt_portal_events
FOR EACH ROW EXECUTE FUNCTION private.prevent_fkt_portal_event_mutation();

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

CREATE OR REPLACE FUNCTION public.accept_fkt_portal_invitation(_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_email text := lower(btrim(coalesce(auth.jwt()->>'email','')));
  v_confirmed_email text;
  v_invite private.fkt_portal_invitations%ROWTYPE;
  v_membership private.fkt_portal_memberships%ROWTYPE;
  v_hash text;
BEGIN
  SELECT lower(btrim(u.email)) INTO v_confirmed_email
  FROM auth.users u
  WHERE u.id=v_actor AND u.email_confirmed_at IS NOT NULL;
  IF v_actor IS NULL OR v_confirmed_email IS NULL OR v_email=''
     OR _token IS NULL OR length(_token) < 40 OR length(_token) > 60 THEN
    RAISE EXCEPTION 'É necessária uma sessão autenticada com email confirmado e um convite válido' USING ERRCODE = '42501';
  END IF;
  v_email := v_confirmed_email;
  v_hash := encode(extensions.digest(convert_to(_token,'UTF8'),'sha256'),'hex');

  SELECT * INTO v_invite
  FROM private.fkt_portal_invitations
  WHERE token_hash=v_hash
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Convite inválido ou já utilizado' USING ERRCODE = 'P0002'; END IF;

  IF v_invite.status='accepted' AND v_invite.accepted_by=v_actor THEN
    RETURN jsonb_build_object('workspace_id',v_invite.workspace_id,'accepted',true,'idempotent',true);
  END IF;
  IF v_invite.status<>'pending' THEN
    RAISE EXCEPTION 'Este convite já não está disponível' USING ERRCODE = 'P0002';
  END IF;
  IF v_invite.expires_at <= clock_timestamp() THEN
    UPDATE private.fkt_portal_invitations SET status='expired',updated_at=clock_timestamp()
    WHERE id=v_invite.id;
    INSERT INTO private.fkt_portal_events
      (workspace_id,invitation_id,event_type,actor_id,normalized_email)
    VALUES (v_invite.workspace_id,v_invite.id,'invitation_expired',v_actor,v_email);
    RETURN jsonb_build_object('accepted',false,'expired',true);
  END IF;
  IF v_email<>v_invite.normalized_email THEN
    RAISE EXCEPTION 'A sessão iniciada não corresponde ao email convidado' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (SELECT 1 FROM public.fkt_global_admins ga WHERE ga.user_id=v_actor) THEN
    RAISE EXCEPTION 'A conta de Administrador Global não pode integrar portais de clientes' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.workspace_members wm
    WHERE wm.workspace_id=v_invite.workspace_id AND wm.user_id=v_actor
  ) OR EXISTS (
    SELECT 1 FROM public.workspaces w
    WHERE w.id=v_invite.workspace_id AND w.user_id=v_actor
  ) THEN
    RAISE EXCEPTION 'A conta já pertence à equipa interna deste workspace' USING ERRCODE = '23505';
  END IF;

  INSERT INTO private.fkt_portal_memberships
    (workspace_id,user_id,invited_by,status,accepted_at,revoked_at,revoked_by,revoked_reason,updated_at)
  VALUES (v_invite.workspace_id,v_actor,v_invite.invited_by,'active',clock_timestamp(),NULL,NULL,NULL,clock_timestamp())
  ON CONFLICT (workspace_id,user_id) DO UPDATE
    SET status='active', invited_by=EXCLUDED.invited_by,
        accepted_at=clock_timestamp(), revoked_at=NULL, revoked_by=NULL,
        revoked_reason=NULL, updated_at=clock_timestamp()
  RETURNING * INTO v_membership;

  UPDATE private.fkt_portal_invitations
  SET status='accepted',accepted_by=v_actor,accepted_at=clock_timestamp(),updated_at=clock_timestamp()
  WHERE id=v_invite.id;

  INSERT INTO private.fkt_portal_events
    (workspace_id,invitation_id,membership_id,event_type,actor_id,target_user_id,normalized_email)
  VALUES (v_invite.workspace_id,v_invite.id,v_membership.id,'invitation_accepted',v_actor,v_actor,v_email);

  RETURN jsonb_build_object('workspace_id',v_invite.workspace_id,'accepted',true);
END;
$function$;

CREATE OR REPLACE FUNCTION public.list_fkt_portal_organizations()
RETURNS TABLE(workspace_id uuid,workspace_name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT m.workspace_id,w.name
  FROM private.fkt_portal_memberships m
  JOIN public.workspaces w ON w.id=m.workspace_id
  WHERE m.user_id=auth.uid() AND m.status='active'
  ORDER BY w.name;
$function$;

CREATE OR REPLACE FUNCTION public.revoke_fkt_portal_membership(
  _workspace_id uuid,
  _user_id uuid,
  _reason text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_owner uuid;
  v_membership private.fkt_portal_memberships%ROWTYPE;
BEGIN
  IF v_actor IS NULL OR _workspace_id IS NULL OR _user_id IS NULL
     OR length(btrim(coalesce(_reason,''))) NOT BETWEEN 3 AND 1000 THEN
    RAISE EXCEPTION 'Parâmetros de revogação inválidos' USING ERRCODE = '22023';
  END IF;
  SELECT user_id INTO v_owner FROM public.workspaces WHERE id=_workspace_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Workspace não encontrado' USING ERRCODE = 'P0002'; END IF;
  IF v_actor<>v_owner THEN
    RAISE EXCEPTION 'Só o titular do workspace pode revogar acessos ao portal' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_membership FROM private.fkt_portal_memberships
  WHERE workspace_id=_workspace_id AND user_id=_user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Acesso ao portal não encontrado' USING ERRCODE = 'P0002'; END IF;
  IF v_membership.status='revoked' THEN RETURN true; END IF;

  UPDATE private.fkt_portal_memberships
  SET status='revoked',revoked_at=clock_timestamp(),revoked_by=v_actor,
      revoked_reason=btrim(_reason),updated_at=clock_timestamp()
  WHERE id=v_membership.id;

  INSERT INTO private.fkt_portal_events
    (workspace_id,membership_id,event_type,actor_id,target_user_id,reason)
  VALUES (_workspace_id,v_membership.id,'membership_revoked',v_actor,_user_id,btrim(_reason));
  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.create_fkt_portal_invitation(uuid,text,timestamptz) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.accept_fkt_portal_invitation(text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.list_fkt_portal_organizations() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.revoke_fkt_portal_membership(uuid,uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_fkt_portal_invitation(uuid,text,timestamptz) TO authenticated;
GRANT EXECUTE ON FUNCTION public.accept_fkt_portal_invitation(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_fkt_portal_organizations() TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_fkt_portal_membership(uuid,uuid,text) TO authenticated;

COMMIT;

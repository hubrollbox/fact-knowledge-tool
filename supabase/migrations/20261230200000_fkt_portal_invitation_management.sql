BEGIN;

CREATE OR REPLACE FUNCTION public.fkt_portal_list_invitations(_workspace_id uuid)
RETURNS TABLE(
  invitation_id uuid,
  email text,
  status text,
  expires_at timestamptz,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_owner uuid;
BEGIN
  SELECT w.user_id INTO v_owner FROM public.workspaces w WHERE w.id=_workspace_id;
  IF v_actor IS NULL OR v_owner IS NULL OR v_actor<>v_owner THEN
    RAISE EXCEPTION 'Só o titular do workspace pode consultar os convites do portal' USING ERRCODE='42501';
  END IF;

  RETURN QUERY
  SELECT i.id,i.normalized_email,
    CASE WHEN i.status='pending' AND i.expires_at<=clock_timestamp()
      THEN 'expired' ELSE i.status END,
    i.expires_at,i.created_at
  FROM private.fkt_portal_invitations i
  WHERE i.workspace_id=_workspace_id
  ORDER BY i.created_at DESC;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fkt_portal_revoke_invitation(
  _invitation_id uuid,
  _reason text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_invitation private.fkt_portal_invitations%ROWTYPE;
  v_owner uuid;
BEGIN
  IF v_actor IS NULL OR _invitation_id IS NULL
     OR length(btrim(coalesce(_reason,''))) NOT BETWEEN 3 AND 1000 THEN
    RAISE EXCEPTION 'Parâmetros de revogação inválidos' USING ERRCODE='22023';
  END IF;

  SELECT * INTO v_invitation
  FROM private.fkt_portal_invitations
  WHERE id=_invitation_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Convite não encontrado' USING ERRCODE='P0002';
  END IF;

  SELECT w.user_id INTO v_owner
  FROM public.workspaces w WHERE w.id=v_invitation.workspace_id;
  IF v_actor<>v_owner THEN
    RAISE EXCEPTION 'Só o titular do workspace pode revogar convites' USING ERRCODE='42501';
  END IF;

  IF v_invitation.status='accepted' THEN
    RAISE EXCEPTION 'Um convite aceite não pode ser revogado; revogue a relação externa' USING ERRCODE='22023';
  END IF;
  IF v_invitation.status='revoked' OR v_invitation.status='expired' THEN
    RETURN true;
  END IF;

  IF v_invitation.expires_at<=clock_timestamp() THEN
    UPDATE private.fkt_portal_invitations
    SET status='expired',updated_at=clock_timestamp()
    WHERE id=v_invitation.id;
    INSERT INTO private.fkt_portal_events
      (workspace_id,invitation_id,event_type,actor_id,normalized_email,reason)
    VALUES
      (v_invitation.workspace_id,v_invitation.id,'invitation_expired',v_actor,v_invitation.normalized_email,btrim(_reason));
    RETURN true;
  END IF;

  UPDATE private.fkt_portal_invitations
  SET status='revoked',revoked_by=v_actor,revoked_at=clock_timestamp(),updated_at=clock_timestamp()
  WHERE id=v_invitation.id;
  INSERT INTO private.fkt_portal_events
    (workspace_id,invitation_id,event_type,actor_id,normalized_email,reason)
  VALUES
    (v_invitation.workspace_id,v_invitation.id,'invitation_revoked',v_actor,v_invitation.normalized_email,btrim(_reason));
  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_portal_list_invitations(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.fkt_portal_revoke_invitation(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fkt_portal_list_invitations(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_portal_revoke_invitation(uuid,text) TO authenticated;

COMMIT;

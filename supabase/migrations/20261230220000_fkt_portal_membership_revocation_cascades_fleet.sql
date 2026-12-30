BEGIN;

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
  v_grant private.fleet_driver_portal_grants%ROWTYPE;
BEGIN
  IF v_actor IS NULL OR _workspace_id IS NULL OR _user_id IS NULL
     OR length(btrim(coalesce(_reason,''))) NOT BETWEEN 3 AND 1000 THEN
    RAISE EXCEPTION 'Parâmetros de revogação inválidos' USING ERRCODE='22023';
  END IF;

  SELECT user_id INTO v_owner FROM public.workspaces WHERE id=_workspace_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Workspace não encontrado' USING ERRCODE='P0002'; END IF;
  IF v_actor<>v_owner THEN
    RAISE EXCEPTION 'Só o titular do workspace pode revogar acessos ao portal' USING ERRCODE='42501';
  END IF;

  SELECT * INTO v_membership
  FROM private.fkt_portal_memberships
  WHERE workspace_id=_workspace_id AND user_id=_user_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Acesso ao portal não encontrado' USING ERRCODE='P0002'; END IF;
  IF v_membership.status='revoked' THEN RETURN true; END IF;

  UPDATE private.fkt_portal_memberships
  SET status='revoked',revoked_at=clock_timestamp(),revoked_by=v_actor,
      revoked_reason=btrim(_reason),updated_at=clock_timestamp()
  WHERE id=v_membership.id;

  INSERT INTO private.fkt_portal_events
    (workspace_id,membership_id,event_type,actor_id,target_user_id,reason)
  VALUES (_workspace_id,v_membership.id,'membership_revoked',v_actor,_user_id,btrim(_reason));

  FOR v_grant IN
    UPDATE private.fleet_driver_portal_grants
    SET status='revoked',revoked_by=v_actor,revoked_at=clock_timestamp(),
        revoked_reason=left('Relação externa revogada: '||btrim(_reason),1000)
    WHERE workspace_id=_workspace_id AND user_id=_user_id AND status='active'
    RETURNING *
  LOOP
    INSERT INTO private.fleet_driver_portal_events
      (workspace_id,grant_id,event_type,actor_id,target_user_id,assignment_id,reason)
    VALUES (
      _workspace_id,v_grant.id,'access_revoked',v_actor,_user_id,
      v_grant.assignment_id,'Relação externa revogada: '||btrim(_reason)
    );
  END LOOP;

  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.revoke_fkt_portal_membership(uuid,uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.revoke_fkt_portal_membership(uuid,uuid,text) TO authenticated;


-- Backfill old revoked memberships so a later invitation cannot reactivate stale Fleet grants.
WITH revoked_grants AS (
  UPDATE private.fleet_driver_portal_grants g
  SET status='revoked',
      revoked_by=coalesce(m.revoked_by,w.user_id),
      revoked_at=coalesce(m.revoked_at,clock_timestamp()),
      revoked_reason=left('Relação externa revogada: '||coalesce(m.revoked_reason,'revogação anterior'),1000)
  FROM private.fkt_portal_memberships m
  JOIN public.workspaces w ON w.id=m.workspace_id
  WHERE m.workspace_id=g.workspace_id AND m.user_id=g.user_id
    AND m.status='revoked' AND g.status='active'
  RETURNING g.*
)
INSERT INTO private.fleet_driver_portal_events
  (workspace_id,grant_id,event_type,actor_id,target_user_id,assignment_id,reason)
SELECT workspace_id,id,'access_revoked',revoked_by,user_id,assignment_id,revoked_reason
FROM revoked_grants;


COMMIT;

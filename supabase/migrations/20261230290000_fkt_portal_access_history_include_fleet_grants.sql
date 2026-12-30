BEGIN;

CREATE OR REPLACE FUNCTION public.fkt_portal_list_access_events(
  _workspace_id uuid,
  _limit integer DEFAULT 100
)
RETURNS TABLE(
  event_id uuid,
  event_type text,
  email text,
  actor_email text,
  reason text,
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
  IF v_actor IS NULL OR _workspace_id IS NULL
     OR _limit IS NULL OR _limit NOT BETWEEN 1 AND 200 THEN
    RAISE EXCEPTION 'Parâmetros do histórico inválidos' USING ERRCODE='22023';
  END IF;

  SELECT w.user_id INTO v_owner
  FROM public.workspaces w
  WHERE w.id=_workspace_id;

  IF v_owner IS NULL OR v_actor<>v_owner THEN
    RAISE EXCEPTION 'Só o titular do workspace pode consultar o histórico do portal' USING ERRCODE='42501';
  END IF;

  RETURN QUERY
  SELECT events.id,events.event_type,events.email,actor.email::text,events.reason,events.created_at
  FROM (
    SELECT e.id,e.event_type,e.normalized_email AS email,e.actor_id,e.reason,e.created_at
    FROM private.fkt_portal_events e
    WHERE e.workspace_id=_workspace_id
    UNION ALL
    SELECT fe.id,fe.event_type,target.email::text,fe.actor_id,fe.reason,fe.created_at
    FROM private.fleet_driver_portal_events fe
    JOIN auth.users target ON target.id=fe.target_user_id
    WHERE fe.workspace_id=_workspace_id
  ) events
  LEFT JOIN auth.users actor ON actor.id=events.actor_id
  ORDER BY events.created_at DESC,events.id DESC
  LIMIT _limit;
END;
$function$;

REVOKE ALL ON FUNCTION public.fkt_portal_list_access_events(uuid,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fkt_portal_list_access_events(uuid,integer) TO authenticated;

COMMIT;

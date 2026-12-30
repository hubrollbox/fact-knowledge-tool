BEGIN;

ALTER TABLE private.fleet_driver_portal_incidents
  ADD COLUMN manager_response text,
  ADD COLUMN responded_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  ADD COLUMN responded_at timestamptz,
  ADD CONSTRAINT fleet_driver_portal_incident_response_length
    CHECK (manager_response IS NULL OR length(btrim(manager_response)) BETWEEN 1 AND 5000),
  ADD CONSTRAINT fleet_driver_portal_incident_response_actor_check
    CHECK ((manager_response IS NULL AND responded_by IS NULL AND responded_at IS NULL)
       OR (manager_response IS NOT NULL AND responded_by IS NOT NULL AND responded_at IS NOT NULL));

CREATE TABLE private.fleet_driver_portal_incident_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES private.fleet_driver_portal_incidents(id) ON DELETE RESTRICT,
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  event_type text NOT NULL CHECK (event_type IN ('status_changed','manager_responded')),
  previous_status text,
  new_status text,
  response text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX fleet_driver_portal_incident_events_incident_created_idx
  ON private.fleet_driver_portal_incident_events(incident_id,created_at DESC);
ALTER TABLE private.fleet_driver_portal_incident_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.fleet_driver_portal_incident_events FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.prevent_fleet_driver_portal_incident_event_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  RAISE EXCEPTION 'O histórico de ocorrências do FKT Portal é append-only' USING ERRCODE='42501';
END;
$function$;
REVOKE ALL ON FUNCTION private.prevent_fleet_driver_portal_incident_event_mutation() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER fleet_driver_portal_incident_events_append_only
BEFORE UPDATE OR DELETE ON private.fleet_driver_portal_incident_events
FOR EACH ROW EXECUTE FUNCTION private.prevent_fleet_driver_portal_incident_event_mutation();

CREATE OR REPLACE FUNCTION public.fleet_portal_list_incident_details(_workspace_id uuid)
RETURNS TABLE(
  incident_id uuid,
  driver_name text,
  driver_email text,
  vehicle_name text,
  registration_number text,
  category text,
  description text,
  occurred_at timestamptz,
  status text,
  created_at timestamptz,
  manager_response text,
  responded_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_owner uuid;
BEGIN
  SELECT w.user_id INTO v_owner FROM public.workspaces w WHERE w.id=_workspace_id;
  IF v_user IS NULL OR v_user<>v_owner
     OR NOT private.fleet_has_capability(_workspace_id,'manage_fleet') THEN
    RAISE EXCEPTION 'Sem autorização para consultar ocorrências do portal' USING ERRCODE='42501';
  END IF;
  RETURN QUERY
  SELECT i.id,e.name::text,u.email::text,asset.display_name::text,
    asset.registration_number::text,i.category,i.description,i.occurred_at,i.status,
    i.created_at,i.manager_response,i.responded_at
  FROM private.fleet_driver_portal_incidents i
  JOIN public.core_entities e ON e.id=i.person_entity_id AND e.workspace_id=i.workspace_id
  JOIN auth.users u ON u.id=i.user_id
  JOIN public.fleet_assignments a ON a.id=i.assignment_id AND a.workspace_id=i.workspace_id
  JOIN public.fleet_assets asset ON asset.id=a.asset_id AND asset.workspace_id=a.workspace_id
  WHERE i.workspace_id=_workspace_id
  ORDER BY i.created_at DESC;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fleet_portal_my_incidents()
RETURNS TABLE(
  incident_id uuid,
  assignment_id uuid,
  category text,
  description text,
  occurred_at timestamptz,
  status text,
  manager_response text,
  responded_at timestamptz,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT i.id,i.assignment_id,i.category,i.description,i.occurred_at,i.status,
    i.manager_response,i.responded_at,i.created_at
  FROM private.fleet_driver_portal_incidents i
  JOIN private.fkt_portal_memberships m
    ON m.workspace_id=i.workspace_id AND m.user_id=i.user_id AND m.status='active'
  JOIN private.fkt_portal_identity_links l
    ON l.workspace_id=i.workspace_id AND l.user_id=i.user_id
      AND l.person_entity_id=i.person_entity_id AND l.revoked_at IS NULL
  JOIN private.fleet_driver_portal_grants g
    ON g.workspace_id=i.workspace_id AND g.user_id=i.user_id
      AND g.assignment_id=i.assignment_id AND g.status='active'
  JOIN public.fleet_assignments a
    ON a.id=i.assignment_id AND a.workspace_id=i.workspace_id
      AND a.person_entity_id=i.person_entity_id AND a.status='active'
  JOIN public.fleet_assets asset
    ON asset.id=a.asset_id AND asset.workspace_id=a.workspace_id
      AND asset.asset_type='vehicle' AND asset.status='active'
  WHERE i.user_id=auth.uid()
  ORDER BY i.created_at DESC;
$function$;

CREATE OR REPLACE FUNCTION public.fleet_portal_update_incident(
  _incident_id uuid,
  _status text,
  _response text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_incident private.fleet_driver_portal_incidents%ROWTYPE;
  v_owner uuid;
  v_response text := nullif(btrim(coalesce(_response,'')),'');
BEGIN
  IF v_user IS NULL OR _incident_id IS NULL
     OR _status NOT IN ('received','in_review','resolved','closed')
     OR (_response IS NOT NULL AND (v_response IS NULL OR length(v_response)>5000)) THEN
    RAISE EXCEPTION 'Dados de actualização da ocorrência inválidos' USING ERRCODE='22023';
  END IF;

  SELECT * INTO v_incident
  FROM private.fleet_driver_portal_incidents
  WHERE id=_incident_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ocorrência não encontrada' USING ERRCODE='P0002'; END IF;

  SELECT w.user_id INTO v_owner FROM public.workspaces w WHERE w.id=v_incident.workspace_id;
  IF v_user<>v_owner OR NOT private.fleet_has_capability(v_incident.workspace_id,'manage_fleet') THEN
    RAISE EXCEPTION 'Sem autorização para actualizar esta ocorrência' USING ERRCODE='42501';
  END IF;

  UPDATE private.fleet_driver_portal_incidents
  SET status=_status,
      manager_response=CASE WHEN _response IS NULL THEN manager_response ELSE v_response END,
      responded_by=CASE WHEN _response IS NULL THEN responded_by ELSE v_user END,
      responded_at=CASE WHEN _response IS NULL THEN responded_at ELSE clock_timestamp() END,
      updated_at=clock_timestamp()
  WHERE id=_incident_id;

  IF v_incident.status<>_status THEN
    INSERT INTO private.fleet_driver_portal_incident_events
      (incident_id,actor_id,event_type,previous_status,new_status)
    VALUES (_incident_id,v_user,'status_changed',v_incident.status,_status);
  END IF;
  IF _response IS NOT NULL THEN
    INSERT INTO private.fleet_driver_portal_incident_events
      (incident_id,actor_id,event_type,response)
    VALUES (_incident_id,v_user,'manager_responded',v_response);
  END IF;
  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.fleet_portal_list_incident_details(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.fleet_portal_my_incidents() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.fleet_portal_update_incident(uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fleet_portal_list_incident_details(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fleet_portal_my_incidents() TO authenticated;
GRANT EXECUTE ON FUNCTION public.fleet_portal_update_incident(uuid,text,text) TO authenticated;

COMMIT;

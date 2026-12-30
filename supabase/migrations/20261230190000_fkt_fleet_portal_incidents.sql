BEGIN;

CREATE TABLE private.fleet_driver_portal_incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  assignment_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  person_entity_id uuid NOT NULL,
  category text NOT NULL CHECK (category IN ('avaria','acidente','manutencao','documentacao','outro')),
  description text NOT NULL CHECK (length(btrim(description)) BETWEEN 10 AND 5000),
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  status text NOT NULL DEFAULT 'received' CHECK (status IN ('received','in_review','resolved','closed')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT fleet_driver_portal_incidents_grant_fk
    FOREIGN KEY(workspace_id,user_id,assignment_id)
    REFERENCES private.fleet_driver_portal_grants(workspace_id,user_id,assignment_id)
    ON DELETE RESTRICT
);
CREATE INDEX fleet_driver_portal_incidents_workspace_created_idx
  ON private.fleet_driver_portal_incidents(workspace_id,created_at DESC);
ALTER TABLE private.fleet_driver_portal_incidents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.fleet_driver_portal_incidents FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.fleet_portal_report_incident(
  _assignment_id uuid,
  _category text,
  _description text,
  _occurred_at timestamptz DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_grant private.fleet_driver_portal_grants%ROWTYPE;
  v_id uuid;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'É necessário iniciar sessão' USING ERRCODE='42501';
  END IF;
  SELECT g.* INTO v_grant
  FROM private.fleet_driver_portal_grants g
  JOIN private.fkt_portal_memberships m
    ON m.workspace_id=g.workspace_id AND m.user_id=g.user_id AND m.status='active'
  JOIN private.fkt_portal_identity_links l
    ON l.workspace_id=g.workspace_id AND l.user_id=g.user_id
      AND l.person_entity_id=g.person_entity_id AND l.revoked_at IS NULL
  JOIN public.fleet_assignments a
    ON a.id=g.assignment_id AND a.workspace_id=g.workspace_id
      AND a.person_entity_id=g.person_entity_id
  JOIN public.fleet_assets asset
    ON asset.id=a.asset_id AND asset.workspace_id=a.workspace_id
  WHERE g.user_id=v_user AND g.assignment_id=_assignment_id
    AND g.status='active' AND a.status='active'
    AND a.starts_at<=clock_timestamp()
    AND (a.ends_at IS NULL OR a.ends_at>clock_timestamp())
    AND asset.asset_type='vehicle' AND asset.status='active'
  FOR SHARE OF g;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Não tem autorização activa para comunicar sobre esta viatura' USING ERRCODE='42501';
  END IF;
  IF _category NOT IN ('avaria','acidente','manutencao','documentacao','outro')
     OR length(btrim(coalesce(_description,''))) NOT BETWEEN 10 AND 5000 THEN
    RAISE EXCEPTION 'Categoria ou descrição inválida' USING ERRCODE='22023';
  END IF;
  INSERT INTO private.fleet_driver_portal_incidents
    (workspace_id,assignment_id,user_id,person_entity_id,category,description,occurred_at)
  VALUES (
    v_grant.workspace_id,_assignment_id,v_user,v_grant.person_entity_id,
    _category,btrim(_description),coalesce(_occurred_at,clock_timestamp())
  )
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fleet_portal_list_incidents(_workspace_id uuid)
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
  created_at timestamptz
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
    asset.registration_number::text,i.category,i.description,i.occurred_at,i.status,i.created_at
  FROM private.fleet_driver_portal_incidents i
  JOIN public.core_entities e
    ON e.id=i.person_entity_id AND e.workspace_id=i.workspace_id
  JOIN auth.users u ON u.id=i.user_id
  JOIN public.fleet_assignments a
    ON a.id=i.assignment_id AND a.workspace_id=i.workspace_id
  JOIN public.fleet_assets asset
    ON asset.id=a.asset_id AND asset.workspace_id=a.workspace_id
  WHERE i.workspace_id=_workspace_id
  ORDER BY i.created_at DESC;
END;
$function$;

REVOKE ALL ON FUNCTION public.fleet_portal_report_incident(uuid,text,text,timestamptz) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.fleet_portal_list_incidents(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fleet_portal_report_incident(uuid,text,text,timestamptz) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fleet_portal_list_incidents(uuid) TO authenticated;

COMMIT;

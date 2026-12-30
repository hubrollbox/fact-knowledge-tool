BEGIN;

-- A portal identity is explicitly linked to one Core person entity per
-- organization. It is not inferred from email, name or record authorship.
CREATE TABLE private.fkt_portal_identity_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  user_id uuid NOT NULL,
  person_entity_id uuid NOT NULL,
  linked_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  linked_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  revoked_at timestamptz,
  revoked_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  revoked_reason text,
  CONSTRAINT fkt_portal_identity_links_membership_fk
    FOREIGN KEY(workspace_id,user_id)
    REFERENCES private.fkt_portal_memberships(workspace_id,user_id) ON DELETE CASCADE,
  CONSTRAINT fkt_portal_identity_links_person_fk
    FOREIGN KEY(person_entity_id,workspace_id)
    REFERENCES public.core_entities(id,workspace_id) ON DELETE RESTRICT,
  CONSTRAINT fkt_portal_identity_links_person_type_check
    CHECK (person_entity_id IS NOT NULL),
  CONSTRAINT fkt_portal_identity_links_revocation_check CHECK (
    (revoked_at IS NULL AND revoked_by IS NULL AND revoked_reason IS NULL)
    OR
    (revoked_at IS NOT NULL AND revoked_by IS NOT NULL
      AND length(btrim(coalesce(revoked_reason,''))) BETWEEN 3 AND 1000)
  ),
  CONSTRAINT fkt_portal_identity_links_workspace_user_unique UNIQUE(workspace_id,user_id),
  CONSTRAINT fkt_portal_identity_links_workspace_person_unique UNIQUE(workspace_id,person_entity_id),
  CONSTRAINT fkt_portal_identity_links_composite_unique UNIQUE(workspace_id,user_id,person_entity_id)
);
ALTER TABLE private.fkt_portal_identity_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.fkt_portal_identity_links FROM PUBLIC,anon,authenticated,service_role;

-- The composite unique key lets the database prove that the linked external
-- identity and the Fleet assignment refer to exactly the same Core person.
ALTER TABLE public.fleet_assignments
  ADD CONSTRAINT fleet_assignments_id_workspace_person_unique
  UNIQUE(id,workspace_id,person_entity_id);

CREATE TABLE private.fleet_driver_portal_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  user_id uuid NOT NULL,
  assignment_id uuid NOT NULL,
  person_entity_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','revoked')),
  granted_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  granted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  revoked_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  revoked_at timestamptz,
  revoked_reason text,
  CONSTRAINT fleet_driver_portal_grants_identity_fk
    FOREIGN KEY(workspace_id,user_id,person_entity_id)
    REFERENCES private.fkt_portal_identity_links(workspace_id,user_id,person_entity_id) ON DELETE RESTRICT,
  CONSTRAINT fleet_driver_portal_grants_assignment_fk
    FOREIGN KEY(assignment_id,workspace_id,person_entity_id)
    REFERENCES public.fleet_assignments(id,workspace_id,person_entity_id) ON DELETE RESTRICT,
  CONSTRAINT fleet_driver_portal_grants_revocation_check CHECK (
    (status='active' AND revoked_by IS NULL AND revoked_at IS NULL AND revoked_reason IS NULL)
    OR
    (status='revoked' AND revoked_by IS NOT NULL AND revoked_at IS NOT NULL
      AND length(btrim(coalesce(revoked_reason,''))) BETWEEN 3 AND 1000)
  ),
  CONSTRAINT fleet_driver_portal_grants_assignment_user_unique UNIQUE(workspace_id,user_id,assignment_id)
);
CREATE INDEX fleet_driver_portal_grants_user_active_idx
  ON private.fleet_driver_portal_grants(workspace_id,user_id)
  WHERE status='active';
ALTER TABLE private.fleet_driver_portal_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.fleet_driver_portal_grants FROM PUBLIC,anon,authenticated,service_role;

CREATE TABLE private.fleet_driver_portal_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  grant_id uuid NOT NULL REFERENCES private.fleet_driver_portal_grants(id) ON DELETE RESTRICT,
  event_type text NOT NULL CHECK (event_type IN ('access_granted','access_reactivated','access_revoked')),
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  target_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  assignment_id uuid NOT NULL,
  reason text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX fleet_driver_portal_events_history_idx
  ON private.fleet_driver_portal_events(workspace_id,grant_id,created_at DESC);
ALTER TABLE private.fleet_driver_portal_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.fleet_driver_portal_events FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.prevent_fleet_driver_portal_event_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  RAISE EXCEPTION 'O histórico do Portal do Motorista é append-only' USING ERRCODE = '42501';
END;
$function$;
REVOKE ALL ON FUNCTION private.prevent_fleet_driver_portal_event_mutation() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER fleet_driver_portal_events_append_only
BEFORE UPDATE OR DELETE ON private.fleet_driver_portal_events
FOR EACH ROW EXECUTE FUNCTION private.prevent_fleet_driver_portal_event_mutation();

CREATE OR REPLACE FUNCTION public.fleet_portal_grant_driver_access(
  _workspace_id uuid,
  _user_id uuid,
  _person_entity_id uuid,
  _assignment_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_link private.fkt_portal_identity_links%ROWTYPE;
  v_grant private.fleet_driver_portal_grants%ROWTYPE;
  v_grant_id uuid;
  v_was_revoked boolean := false;
BEGIN
  IF v_actor IS NULL OR NOT private.fleet_has_capability(_workspace_id,'manage_fleet') THEN
    RAISE EXCEPTION 'Apenas o Owner com acesso activo ao FKT Frota pode conceder acesso ao motorista' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM private.fkt_portal_memberships m
    WHERE m.workspace_id=_workspace_id AND m.user_id=_user_id AND m.status='active'
  ) THEN
    RAISE EXCEPTION 'O utilizador não tem uma relação activa com o FKT Portal desta organização' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.core_entities e
    WHERE e.id=_person_entity_id AND e.workspace_id=_workspace_id AND e.entity_type='person'
  ) THEN
    RAISE EXCEPTION 'A entidade indicada não é uma pessoa deste workspace' USING ERRCODE = '23503';
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM public.fleet_assignments a
    JOIN public.fleet_assets asset
      ON asset.id=a.asset_id AND asset.workspace_id=a.workspace_id
    WHERE a.id=_assignment_id
      AND a.workspace_id=_workspace_id
      AND a.person_entity_id=_person_entity_id
      AND a.assignment_type='operator'
      AND a.status='active'
      AND a.starts_at<=clock_timestamp()
      AND (a.ends_at IS NULL OR a.ends_at>clock_timestamp())
      AND asset.asset_type='vehicle'
      AND asset.status='active'
  ) THEN
    RAISE EXCEPTION 'Não existe uma afectação activa de motorista a uma viatura válida' USING ERRCODE = '23503';
  END IF;

  SELECT * INTO v_link
  FROM private.fkt_portal_identity_links
  WHERE workspace_id=_workspace_id AND user_id=_user_id
  FOR UPDATE;

  IF FOUND AND v_link.person_entity_id<>_person_entity_id THEN
    RAISE EXCEPTION 'A identidade externa já está ligada a outra pessoa nesta organização' USING ERRCODE = '23505';
  END IF;

  IF NOT FOUND THEN
    INSERT INTO private.fkt_portal_identity_links
      (workspace_id,user_id,person_entity_id,linked_by)
    VALUES (_workspace_id,_user_id,_person_entity_id,v_actor)
    RETURNING * INTO v_link;
  ELSIF v_link.revoked_at IS NOT NULL THEN
    RAISE EXCEPTION 'A ligação da identidade à pessoa foi revogada; exige revisão explícita' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_grant
  FROM private.fleet_driver_portal_grants
  WHERE workspace_id=_workspace_id AND user_id=_user_id AND assignment_id=_assignment_id
  FOR UPDATE;
  v_was_revoked := FOUND AND v_grant.status='revoked';

  INSERT INTO private.fleet_driver_portal_grants
    (workspace_id,user_id,assignment_id,person_entity_id,granted_by,status,revoked_by,revoked_at,revoked_reason)
  VALUES (_workspace_id,_user_id,_assignment_id,_person_entity_id,v_actor,'active',NULL,NULL,NULL)
  ON CONFLICT (workspace_id,user_id,assignment_id) DO UPDATE
    SET status='active',granted_by=EXCLUDED.granted_by,granted_at=clock_timestamp(),
        revoked_by=NULL,revoked_at=NULL,revoked_reason=NULL
  RETURNING * INTO v_grant;

  v_grant_id:=v_grant.id;
  INSERT INTO private.fleet_driver_portal_events
    (workspace_id,grant_id,event_type,actor_id,target_user_id,assignment_id)
  VALUES (
    _workspace_id,v_grant_id,
    CASE WHEN v_was_revoked THEN 'access_reactivated' ELSE 'access_granted' END,
    v_actor,_user_id,_assignment_id
  );
  RETURN v_grant_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fleet_portal_my_contexts()
RETURNS TABLE(
  workspace_id uuid,
  workspace_name text,
  assignment_id uuid,
  asset_id uuid,
  vehicle_name text,
  registration_number text,
  make text,
  model text,
  starts_at timestamptz,
  ends_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT g.workspace_id,w.name::text,a.id,a.asset_id,asset.display_name,asset.registration_number,asset.make,asset.model,a.starts_at,a.ends_at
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
  JOIN public.workspace_modules wm
    ON wm.workspace_id=g.workspace_id AND wm.module_slug='fleet' AND wm.is_active
  JOIN public.workspaces w ON w.id=g.workspace_id
  WHERE g.user_id=auth.uid()
    AND g.status='active'
    AND a.assignment_type='operator'
    AND a.status='active'
    AND a.starts_at<=clock_timestamp()
    AND (a.ends_at IS NULL OR a.ends_at>clock_timestamp())
    AND asset.asset_type='vehicle'
    AND asset.status='active'
  ORDER BY a.starts_at DESC;
$function$;

CREATE OR REPLACE FUNCTION public.fleet_portal_revoke_driver_access(
  _grant_id uuid,
  _reason text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_grant private.fleet_driver_portal_grants%ROWTYPE;
  v_owner uuid;
BEGIN
  IF v_actor IS NULL OR _grant_id IS NULL
     OR length(btrim(coalesce(_reason,''))) NOT BETWEEN 3 AND 1000 THEN
    RAISE EXCEPTION 'Parâmetros de revogação inválidos' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_grant
  FROM private.fleet_driver_portal_grants
  WHERE id=_grant_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Acesso do motorista não encontrado' USING ERRCODE = 'P0002'; END IF;
  SELECT user_id INTO v_owner FROM public.workspaces WHERE id=v_grant.workspace_id;
  IF v_actor<>v_owner THEN
    RAISE EXCEPTION 'Só o titular do workspace pode revogar o acesso do motorista' USING ERRCODE = '42501';
  END IF;
  IF v_grant.status='revoked' THEN RETURN true; END IF;

  UPDATE private.fleet_driver_portal_grants
  SET status='revoked',revoked_by=v_actor,revoked_at=clock_timestamp(),revoked_reason=btrim(_reason)
  WHERE id=v_grant.id;
  INSERT INTO private.fleet_driver_portal_events
    (workspace_id,grant_id,event_type,actor_id,target_user_id,assignment_id,reason)
  VALUES (v_grant.workspace_id,v_grant.id,'access_revoked',v_actor,v_grant.user_id,v_grant.assignment_id,btrim(_reason));
  RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fkt_portal_list_memberships(_workspace_id uuid)
RETURNS TABLE(user_id uuid,email text,accepted_at timestamptz)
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
    RAISE EXCEPTION 'Só o titular do workspace pode consultar os utilizadores externos' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT m.user_id,u.email::text,m.accepted_at
  FROM private.fkt_portal_memberships m
  JOIN auth.users u ON u.id=m.user_id
  WHERE m.workspace_id=_workspace_id AND m.status='active'
  ORDER BY lower(u.email);
END;
$function$;

CREATE OR REPLACE FUNCTION public.fleet_portal_driver_assignment_options(_workspace_id uuid)
RETURNS TABLE(
  assignment_id uuid,
  person_entity_id uuid,
  person_name text,
  vehicle_name text,
  registration_number text,
  starts_at timestamptz,
  ends_at timestamptz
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
  IF v_actor IS NULL OR v_owner IS NULL OR v_actor<>v_owner
     OR NOT private.fleet_has_capability(_workspace_id,'manage_fleet') THEN
    RAISE EXCEPTION 'Só o Owner com acesso activo ao FKT Frota pode consultar as afectações' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT a.id,a.person_entity_id,e.name::text,asset.display_name::text,
    asset.registration_number::text,a.starts_at,a.ends_at
  FROM public.fleet_assignments a
  JOIN public.core_entities e
    ON e.id=a.person_entity_id AND e.workspace_id=a.workspace_id AND e.entity_type='person'
  JOIN public.fleet_assets asset
    ON asset.id=a.asset_id AND asset.workspace_id=a.workspace_id
  WHERE a.workspace_id=_workspace_id
    AND a.assignment_type='operator'
    AND a.status='active'
    AND a.starts_at<=clock_timestamp()
    AND (a.ends_at IS NULL OR a.ends_at>clock_timestamp())
    AND asset.asset_type='vehicle'
    AND asset.status='active'
  ORDER BY e.name,asset.display_name;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fleet_portal_list_driver_access(_workspace_id uuid)
RETURNS TABLE(
  grant_id uuid,
  user_id uuid,
  email text,
  person_name text,
  assignment_id uuid,
  vehicle_name text,
  registration_number text,
  status text,
  granted_at timestamptz,
  revoked_at timestamptz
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
    RAISE EXCEPTION 'Só o titular do workspace pode consultar os acessos de motoristas' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT g.id,g.user_id,u.email::text,e.name::text,g.assignment_id,
    asset.display_name::text,asset.registration_number::text,g.status,g.granted_at,g.revoked_at
  FROM private.fleet_driver_portal_grants g
  JOIN auth.users u ON u.id=g.user_id
  JOIN public.core_entities e
    ON e.id=g.person_entity_id AND e.workspace_id=g.workspace_id
  JOIN public.fleet_assignments a
    ON a.id=g.assignment_id AND a.workspace_id=g.workspace_id
  JOIN public.fleet_assets asset
    ON asset.id=a.asset_id AND asset.workspace_id=a.workspace_id
  WHERE g.workspace_id=_workspace_id
  ORDER BY g.granted_at DESC;
END;
$function$;

REVOKE ALL ON FUNCTION public.fleet_portal_grant_driver_access(uuid,uuid,uuid,uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.fleet_portal_my_contexts() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.fleet_portal_revoke_driver_access(uuid,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.fkt_portal_list_memberships(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.fleet_portal_driver_assignment_options(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.fleet_portal_list_driver_access(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fleet_portal_grant_driver_access(uuid,uuid,uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fleet_portal_my_contexts() TO authenticated;
GRANT EXECUTE ON FUNCTION public.fleet_portal_revoke_driver_access(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fkt_portal_list_memberships(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fleet_portal_driver_assignment_options(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fleet_portal_list_driver_access(uuid) TO authenticated;

COMMIT;

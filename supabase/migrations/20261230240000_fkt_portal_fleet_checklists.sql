BEGIN;

CREATE TABLE private.fleet_driver_portal_checklists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  assignment_id uuid NOT NULL REFERENCES public.fleet_assignments(id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 180),
  description text CHECK (description IS NULL OR length(description)<=2000),
  items jsonb NOT NULL CHECK (
    CASE WHEN jsonb_typeof(items)='array'
      THEN jsonb_array_length(items) BETWEEN 1 AND 50
      ELSE false END
  ),
  status text NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned','completed','revoked')),
  responses jsonb,
  notes text CHECK (notes IS NULL OR length(notes)<=2000),
  assigned_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  submitted_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  submitted_at timestamptz,
  revoked_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  revoked_at timestamptz,
  revoked_reason text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT fleet_driver_portal_checklist_lifecycle CHECK (
    (status='assigned' AND submitted_by IS NULL AND submitted_at IS NULL
      AND revoked_by IS NULL AND revoked_at IS NULL AND revoked_reason IS NULL)
    OR (status='completed' AND submitted_by IS NOT NULL AND submitted_at IS NOT NULL
      AND jsonb_typeof(responses)='object' AND revoked_by IS NULL AND revoked_at IS NULL)
    OR (status='revoked' AND revoked_by IS NOT NULL AND revoked_at IS NOT NULL
      AND length(btrim(coalesce(revoked_reason,''))) BETWEEN 3 AND 1000)
  )
);
CREATE INDEX fleet_driver_portal_checklists_driver_idx
  ON private.fleet_driver_portal_checklists(workspace_id,user_id,assignment_id,status,created_at DESC);
ALTER TABLE private.fleet_driver_portal_checklists ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.fleet_driver_portal_checklists FROM PUBLIC,anon,authenticated,service_role;

CREATE TABLE private.fleet_driver_portal_checklist_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  checklist_id uuid NOT NULL REFERENCES private.fleet_driver_portal_checklists(id) ON DELETE RESTRICT,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  event_type text NOT NULL CHECK (event_type IN ('assigned','submitted','revoked')),
  reason text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE private.fleet_driver_portal_checklist_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.fleet_driver_portal_checklist_events FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.prevent_fleet_driver_portal_checklist_event_mutation()
RETURNS trigger LANGUAGE plpgsql SET search_path = ''
AS $function$
BEGIN
  RAISE EXCEPTION 'O histórico de checklists do Portal do Motorista é append-only' USING ERRCODE='42501';
END;
$function$;
REVOKE ALL ON FUNCTION private.prevent_fleet_driver_portal_checklist_event_mutation() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER fleet_driver_portal_checklist_events_append_only
BEFORE UPDATE OR DELETE ON private.fleet_driver_portal_checklist_events
FOR EACH ROW EXECUTE FUNCTION private.prevent_fleet_driver_portal_checklist_event_mutation();

CREATE OR REPLACE FUNCTION private.revoke_fleet_driver_portal_checklists_on_access_revocation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE v_checklist private.fleet_driver_portal_checklists%ROWTYPE;
BEGIN
  IF NEW.status='revoked' AND OLD.status<>'revoked' THEN
    FOR v_checklist IN
      UPDATE private.fleet_driver_portal_checklists
      SET status='revoked',revoked_by=NEW.revoked_by,revoked_at=clock_timestamp(),
          revoked_reason=left('Acesso do motorista revogado: '||coalesce(NEW.revoked_reason,'sem motivo'),1000),
          updated_at=clock_timestamp()
      WHERE workspace_id=NEW.workspace_id AND user_id=NEW.user_id
        AND assignment_id=NEW.assignment_id AND status='assigned'
      RETURNING *
    LOOP
      INSERT INTO private.fleet_driver_portal_checklist_events
        (checklist_id,workspace_id,actor_id,event_type,reason)
      VALUES (v_checklist.id,NEW.workspace_id,coalesce(NEW.revoked_by,NEW.granted_by),
        'revoked',v_checklist.revoked_reason);
    END LOOP;
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.revoke_fleet_driver_portal_checklists_on_access_revocation() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER fleet_driver_portal_checklists_access_revocation
AFTER UPDATE OF status ON private.fleet_driver_portal_grants
FOR EACH ROW EXECUTE FUNCTION private.revoke_fleet_driver_portal_checklists_on_access_revocation();

CREATE OR REPLACE FUNCTION public.fleet_portal_assign_checklist(
  _driver_grant_id uuid,
  _title text,
  _description text,
  _items jsonb
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_user uuid:=auth.uid();
  v_grant private.fleet_driver_portal_grants%ROWTYPE;
  v_items jsonb;
  v_id uuid;
BEGIN
  IF v_user IS NULL OR length(btrim(coalesce(_title,''))) NOT BETWEEN 1 AND 180
     OR length(coalesce(_description,''))>2000 THEN
    RAISE EXCEPTION 'Título ou descrição do checklist inválidos' USING ERRCODE='22023';
  END IF;
  IF jsonb_typeof(_items) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Os itens do checklist têm de ser uma lista' USING ERRCODE='22023';
  END IF;
  IF jsonb_array_length(_items) NOT BETWEEN 1 AND 50
     OR EXISTS (
       SELECT 1 FROM jsonb_array_elements(_items) x(value)
       WHERE jsonb_typeof(value)<>'string'
          OR length(btrim(value #>> '{}')) NOT BETWEEN 1 AND 250
     ) THEN
    RAISE EXCEPTION 'O checklist deve conter entre 1 e 50 itens válidos' USING ERRCODE='22023';
  END IF;

  SELECT * INTO v_grant FROM private.fleet_driver_portal_grants
  WHERE id=_driver_grant_id AND status='active' FOR SHARE;
  IF NOT FOUND OR NOT EXISTS (
    SELECT 1 FROM public.workspaces w
    WHERE w.id=v_grant.workspace_id AND w.user_id=v_user
  ) OR NOT private.fleet_has_capability(v_grant.workspace_id,'manage_fleet')
     OR NOT EXISTS (
       SELECT 1 FROM private.fkt_portal_memberships m
       JOIN private.fkt_portal_identity_links l
         ON l.workspace_id=m.workspace_id AND l.user_id=m.user_id AND l.revoked_at IS NULL
       WHERE m.workspace_id=v_grant.workspace_id AND m.user_id=v_grant.user_id
         AND m.status='active' AND l.person_entity_id=v_grant.person_entity_id
     )
     OR NOT EXISTS (
       SELECT 1 FROM public.fleet_assignments a
       JOIN public.fleet_assets asset ON asset.id=a.asset_id AND asset.workspace_id=a.workspace_id
       WHERE a.id=v_grant.assignment_id AND a.workspace_id=v_grant.workspace_id
         AND a.person_entity_id=v_grant.person_entity_id AND a.assignment_type='operator'
         AND a.status='active' AND a.starts_at<=clock_timestamp()
         AND (a.ends_at IS NULL OR a.ends_at>clock_timestamp())
         AND asset.asset_type='vehicle' AND asset.status='active'
     ) THEN
    RAISE EXCEPTION 'Sem autorização ou afectação inválida para criar checklist' USING ERRCODE='42501';
  END IF;

  SELECT jsonb_agg(
    jsonb_build_object('id',gen_random_uuid(),'label',btrim(value #>> '{}'),'required',true)
    ORDER BY ordinality
  ) INTO v_items
  FROM jsonb_array_elements(_items) WITH ORDINALITY AS x(value,ordinality);

  INSERT INTO private.fleet_driver_portal_checklists
    (workspace_id,user_id,assignment_id,title,description,items,assigned_by)
  VALUES (v_grant.workspace_id,v_grant.user_id,v_grant.assignment_id,
    btrim(_title),nullif(btrim(coalesce(_description,'')),''),v_items,v_user)
  RETURNING id INTO v_id;

  INSERT INTO private.fleet_driver_portal_checklist_events
    (checklist_id,workspace_id,actor_id,event_type)
  VALUES (v_id,v_grant.workspace_id,v_user,'assigned');
  RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fleet_portal_my_checklists()
RETURNS TABLE(
  checklist_id uuid,assignment_id uuid,vehicle_name text,title text,description text,
  items jsonb,status text,responses jsonb,notes text,created_at timestamptz,submitted_at timestamptz
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
  SELECT c.id,c.assignment_id,asset.display_name::text,c.title,c.description,
    c.items,c.status,c.responses,c.notes,c.created_at,c.submitted_at
  FROM private.fleet_driver_portal_checklists c
  JOIN private.fkt_portal_memberships m
    ON m.workspace_id=c.workspace_id AND m.user_id=c.user_id AND m.status='active'
  JOIN private.fkt_portal_identity_links l
    ON l.workspace_id=c.workspace_id AND l.user_id=c.user_id AND l.revoked_at IS NULL
  JOIN private.fleet_driver_portal_grants g
    ON g.workspace_id=c.workspace_id AND g.user_id=c.user_id
      AND g.assignment_id=c.assignment_id AND g.status='active'
  JOIN public.fleet_assignments a
    ON a.id=c.assignment_id AND a.workspace_id=c.workspace_id
      AND a.person_entity_id=l.person_entity_id AND a.assignment_type='operator'
      AND a.status='active' AND a.starts_at<=clock_timestamp()
      AND (a.ends_at IS NULL OR a.ends_at>clock_timestamp())
  JOIN public.fleet_assets asset
    ON asset.id=a.asset_id AND asset.workspace_id=a.workspace_id
      AND asset.asset_type='vehicle' AND asset.status='active'
  JOIN public.workspace_modules wm
    ON wm.workspace_id=c.workspace_id AND wm.module_slug='fleet' AND wm.is_active
  WHERE c.user_id=auth.uid() AND c.status IN ('assigned','completed')
  ORDER BY c.created_at DESC;
$function$;

CREATE OR REPLACE FUNCTION public.fleet_portal_submit_checklist(
  _checklist_id uuid,
  _responses jsonb,
  _notes text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_user uuid:=auth.uid();
  v_checklist private.fleet_driver_portal_checklists%ROWTYPE;
BEGIN
  IF v_user IS NULL OR jsonb_typeof(_responses) IS DISTINCT FROM 'object'
     OR length(coalesce(_notes,''))>2000 THEN
    RAISE EXCEPTION 'Respostas do checklist inválidas' USING ERRCODE='22023';
  END IF;
  SELECT * INTO v_checklist FROM private.fleet_driver_portal_checklists
  WHERE id=_checklist_id AND user_id=v_user AND status='assigned'
  FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS (
    SELECT 1 FROM private.fkt_portal_memberships m
    JOIN private.fkt_portal_identity_links l
      ON l.workspace_id=m.workspace_id AND l.user_id=m.user_id AND l.revoked_at IS NULL
    JOIN private.fleet_driver_portal_grants g
      ON g.workspace_id=m.workspace_id AND g.user_id=m.user_id
      AND g.assignment_id=v_checklist.assignment_id AND g.status='active'
    JOIN public.fleet_assignments a
      ON a.id=v_checklist.assignment_id AND a.workspace_id=m.workspace_id
      AND a.person_entity_id=l.person_entity_id AND a.assignment_type='operator'
      AND a.status='active' AND a.starts_at<=clock_timestamp()
      AND (a.ends_at IS NULL OR a.ends_at>clock_timestamp())
    JOIN public.fleet_assets asset
      ON asset.id=a.asset_id AND asset.workspace_id=a.workspace_id
      AND asset.asset_type='vehicle' AND asset.status='active'
    JOIN public.workspace_modules wm
      ON wm.workspace_id=m.workspace_id AND wm.module_slug='fleet' AND wm.is_active
    WHERE m.workspace_id=v_checklist.workspace_id AND m.user_id=v_user AND m.status='active'
  ) THEN
    RAISE EXCEPTION 'Sem autorização para submeter este checklist' USING ERRCODE='42501';
  END IF;

  IF (SELECT count(*) FROM jsonb_object_keys(_responses))<>jsonb_array_length(v_checklist.items)
     OR EXISTS (
       SELECT 1 FROM jsonb_array_elements(v_checklist.items) AS x(item)
       WHERE NOT (_responses ? (x.item->>'id'))
          OR coalesce(_responses->>(x.item->>'id'),'') NOT IN ('ok','issue','na')
     )
     OR EXISTS (
       SELECT 1 FROM jsonb_object_keys(_responses) AS x(response_key)
       WHERE NOT EXISTS (
         SELECT 1 FROM jsonb_array_elements(v_checklist.items) AS y(item)
         WHERE y.item->>'id'=x.response_key
       )
     ) THEN
    RAISE EXCEPTION 'É necessário responder a todos os itens do checklist' USING ERRCODE='22023';
  END IF;

  UPDATE private.fleet_driver_portal_checklists
  SET status='completed',responses=_responses,
      notes=nullif(btrim(coalesce(_notes,'')),''),
      submitted_by=v_user,submitted_at=clock_timestamp(),updated_at=clock_timestamp()
  WHERE id=_checklist_id;
  INSERT INTO private.fleet_driver_portal_checklist_events
    (checklist_id,workspace_id,actor_id,event_type)
  VALUES (_checklist_id,v_checklist.workspace_id,v_user,'submitted');
  RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fleet_portal_list_checklists(_workspace_id uuid)
RETURNS TABLE(
  checklist_id uuid,driver_email text,vehicle_name text,title text,description text,
  items jsonb,status text,responses jsonb,notes text,created_at timestamptz,submitted_at timestamptz
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE v_user uuid:=auth.uid();
BEGIN
  IF v_user IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.workspaces w WHERE w.id=_workspace_id AND w.user_id=v_user
  ) OR NOT private.fleet_has_capability(_workspace_id,'manage_fleet') THEN
    RAISE EXCEPTION 'Sem autorização para consultar checklists do portal' USING ERRCODE='42501';
  END IF;
  RETURN QUERY
  SELECT c.id,u.email::text,asset.display_name::text,c.title,c.description,c.items,
    c.status,c.responses,c.notes,c.created_at,c.submitted_at
  FROM private.fleet_driver_portal_checklists c
  JOIN auth.users u ON u.id=c.user_id
  JOIN public.fleet_assignments a ON a.id=c.assignment_id AND a.workspace_id=c.workspace_id
  JOIN public.fleet_assets asset ON asset.id=a.asset_id AND asset.workspace_id=a.workspace_id
  WHERE c.workspace_id=_workspace_id
  ORDER BY c.created_at DESC;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fleet_portal_revoke_checklist(_checklist_id uuid,_reason text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE v_user uuid:=auth.uid(); v_checklist private.fleet_driver_portal_checklists%ROWTYPE;
BEGIN
  IF v_user IS NULL OR length(btrim(coalesce(_reason,''))) NOT BETWEEN 3 AND 1000 THEN
    RAISE EXCEPTION 'Motivo de revogação inválido' USING ERRCODE='22023';
  END IF;
  SELECT * INTO v_checklist FROM private.fleet_driver_portal_checklists
  WHERE id=_checklist_id FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS (
    SELECT 1 FROM public.workspaces w WHERE w.id=v_checklist.workspace_id AND w.user_id=v_user
  ) OR NOT private.fleet_has_capability(v_checklist.workspace_id,'manage_fleet') THEN
    RAISE EXCEPTION 'Sem autorização para revogar este checklist' USING ERRCODE='42501';
  END IF;
  IF v_checklist.status='revoked' THEN RETURN true; END IF;
  IF v_checklist.status='completed' THEN
    RAISE EXCEPTION 'Um checklist submetido não pode ser revogado' USING ERRCODE='22023';
  END IF;
  UPDATE private.fleet_driver_portal_checklists
  SET status='revoked',revoked_by=v_user,revoked_at=clock_timestamp(),
      revoked_reason=btrim(_reason),updated_at=clock_timestamp()
  WHERE id=_checklist_id;
  INSERT INTO private.fleet_driver_portal_checklist_events
    (checklist_id,workspace_id,actor_id,event_type,reason)
  VALUES (_checklist_id,v_checklist.workspace_id,v_user,'revoked',btrim(_reason));
  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.fleet_portal_assign_checklist(uuid,text,text,jsonb) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.fleet_portal_my_checklists() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.fleet_portal_submit_checklist(uuid,jsonb,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.fleet_portal_list_checklists(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.fleet_portal_revoke_checklist(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fleet_portal_assign_checklist(uuid,text,text,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fleet_portal_my_checklists() TO authenticated;
GRANT EXECUTE ON FUNCTION public.fleet_portal_submit_checklist(uuid,jsonb,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fleet_portal_list_checklists(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fleet_portal_revoke_checklist(uuid,text) TO authenticated;

COMMIT;

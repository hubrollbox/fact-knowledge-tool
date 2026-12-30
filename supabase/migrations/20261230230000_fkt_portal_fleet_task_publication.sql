BEGIN;

CREATE TABLE private.fleet_driver_portal_task_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  assignment_id uuid NOT NULL REFERENCES public.fleet_assignments(id) ON DELETE RESTRICT,
  task_id uuid NOT NULL REFERENCES public.core_tasks(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','revoked')),
  granted_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  granted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  revoked_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  revoked_at timestamptz,
  revoked_reason text,
  CONSTRAINT fleet_driver_portal_task_grant_lifecycle CHECK (
    (status='active' AND revoked_by IS NULL AND revoked_at IS NULL AND revoked_reason IS NULL)
    OR (status='revoked' AND revoked_by IS NOT NULL AND revoked_at IS NOT NULL
      AND length(btrim(coalesce(revoked_reason,''))) BETWEEN 3 AND 1000)
  ),
  CONSTRAINT fleet_driver_portal_task_grant_unique UNIQUE(workspace_id,user_id,assignment_id,task_id)
);
ALTER TABLE private.fleet_driver_portal_task_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.fleet_driver_portal_task_grants FROM PUBLIC,anon,authenticated,service_role;

CREATE TABLE private.fleet_driver_portal_task_acknowledgements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  grant_id uuid NOT NULL UNIQUE REFERENCES private.fleet_driver_portal_task_grants(id) ON DELETE RESTRICT,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  note text CHECK (note IS NULL OR length(btrim(note))<=2000),
  acknowledged_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE private.fleet_driver_portal_task_acknowledgements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.fleet_driver_portal_task_acknowledgements FROM PUBLIC,anon,authenticated,service_role;

CREATE TABLE private.fleet_driver_portal_task_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  grant_id uuid NOT NULL REFERENCES private.fleet_driver_portal_task_grants(id) ON DELETE RESTRICT,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  event_type text NOT NULL CHECK (event_type IN ('published','revoked','acknowledged')),
  reason text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE private.fleet_driver_portal_task_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.fleet_driver_portal_task_events FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.prevent_fleet_driver_portal_task_event_mutation()
RETURNS trigger LANGUAGE plpgsql SET search_path = ''
AS $function$
BEGIN
  RAISE EXCEPTION 'O histórico de tarefas do Portal do Motorista é append-only' USING ERRCODE='42501';
END;
$function$;
REVOKE ALL ON FUNCTION private.prevent_fleet_driver_portal_task_event_mutation() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER fleet_driver_portal_task_events_append_only
BEFORE UPDATE OR DELETE ON private.fleet_driver_portal_task_events
FOR EACH ROW EXECUTE FUNCTION private.prevent_fleet_driver_portal_task_event_mutation();

CREATE OR REPLACE FUNCTION private.revoke_fleet_driver_portal_tasks_on_access_revocation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE v_task_grant private.fleet_driver_portal_task_grants%ROWTYPE;
BEGIN
  IF NEW.status='revoked' AND OLD.status<>'revoked' THEN
    FOR v_task_grant IN
      UPDATE private.fleet_driver_portal_task_grants
      SET status='revoked',revoked_by=NEW.revoked_by,revoked_at=clock_timestamp(),
          revoked_reason=left('Acesso do motorista revogado: '||coalesce(NEW.revoked_reason,'sem motivo'),1000)
      WHERE workspace_id=NEW.workspace_id AND user_id=NEW.user_id
        AND assignment_id=NEW.assignment_id AND status='active'
      RETURNING *
    LOOP
      INSERT INTO private.fleet_driver_portal_task_events
        (grant_id,workspace_id,actor_id,event_type,reason)
      VALUES (v_task_grant.id,NEW.workspace_id,coalesce(NEW.revoked_by,NEW.granted_by),
        'revoked',v_task_grant.revoked_reason);
    END LOOP;
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.revoke_fleet_driver_portal_tasks_on_access_revocation() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER fleet_driver_portal_tasks_access_revocation
AFTER UPDATE OF status ON private.fleet_driver_portal_grants
FOR EACH ROW EXECUTE FUNCTION private.revoke_fleet_driver_portal_tasks_on_access_revocation();

CREATE OR REPLACE FUNCTION public.fleet_portal_driver_task_options(_workspace_id uuid,_assignment_id uuid)
RETURNS TABLE(task_id uuid,title text,description text,due_date date,priority text,status text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE v_user uuid:=auth.uid();
BEGIN
  IF v_user IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.workspaces w
    WHERE w.id=_workspace_id AND w.user_id=v_user
  ) OR NOT private.fleet_has_capability(_workspace_id,'manage_fleet') THEN
    RAISE EXCEPTION 'Sem autorização para consultar tarefas Fleet' USING ERRCODE='42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.fleet_assignments a
    JOIN public.fleet_assets asset ON asset.id=a.asset_id AND asset.workspace_id=a.workspace_id
    WHERE a.id=_assignment_id AND a.workspace_id=_workspace_id
      AND a.assignment_type='operator' AND a.status='active'
      AND a.starts_at<=clock_timestamp() AND (a.ends_at IS NULL OR a.ends_at>clock_timestamp())
      AND asset.asset_type='vehicle' AND asset.status='active'
  ) THEN
    RAISE EXCEPTION 'Afectação de motorista inválida ou inactiva' USING ERRCODE='22023';
  END IF;
  RETURN QUERY
  SELECT t.id,t.title,t.description,t.due_date,t.priority,t.status
  FROM public.core_tasks t
  WHERE t.workspace_id=_workspace_id AND t.related_module='fleet'
    AND t.status IN ('open','in_progress')
    AND NOT EXISTS (
      SELECT 1 FROM private.fleet_driver_portal_task_grants g
      WHERE g.workspace_id=_workspace_id AND g.assignment_id=_assignment_id
        AND g.task_id=t.id AND g.status='active'
    )
  ORDER BY t.due_date NULLS LAST,t.created_at DESC;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fleet_portal_publish_task(_driver_grant_id uuid,_task_id uuid)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_user uuid:=auth.uid();
  v_driver_grant private.fleet_driver_portal_grants%ROWTYPE;
  v_task public.core_tasks%ROWTYPE;
  v_id uuid;
BEGIN
  SELECT * INTO v_driver_grant FROM private.fleet_driver_portal_grants
  WHERE id=_driver_grant_id AND status='active'
  FOR SHARE;
  IF NOT FOUND OR v_user IS NULL
     OR NOT private.fleet_has_capability(v_driver_grant.workspace_id,'manage_fleet')
     OR NOT EXISTS (
       SELECT 1 FROM public.workspaces w
       WHERE w.id=v_driver_grant.workspace_id AND w.user_id=v_user
     )
     OR NOT EXISTS (
       SELECT 1 FROM private.fkt_portal_memberships m
       JOIN private.fkt_portal_identity_links l
         ON l.workspace_id=m.workspace_id AND l.user_id=m.user_id
         AND l.revoked_at IS NULL
       WHERE m.workspace_id=v_driver_grant.workspace_id
         AND m.user_id=v_driver_grant.user_id AND m.status='active'
         AND l.person_entity_id=v_driver_grant.person_entity_id
     )
     OR NOT EXISTS (
       SELECT 1 FROM public.fleet_assignments a
       JOIN public.fleet_assets asset
         ON asset.id=a.asset_id AND asset.workspace_id=a.workspace_id
       WHERE a.id=v_driver_grant.assignment_id
         AND a.workspace_id=v_driver_grant.workspace_id
         AND a.assignment_type='operator' AND a.status='active'
         AND a.starts_at<=clock_timestamp()
         AND (a.ends_at IS NULL OR a.ends_at>clock_timestamp())
         AND asset.asset_type='vehicle' AND asset.status='active'
     ) THEN
    RAISE EXCEPTION 'Sem autorização ou concessão de motorista inválida' USING ERRCODE='42501';
  END IF;
  SELECT * INTO v_task FROM public.core_tasks
  WHERE id=_task_id AND workspace_id=v_driver_grant.workspace_id
    AND related_module='fleet' AND status IN ('open','in_progress');
  IF NOT FOUND THEN RAISE EXCEPTION 'Tarefa Fleet não encontrada ou não publicável' USING ERRCODE='P0002'; END IF;

  INSERT INTO private.fleet_driver_portal_task_grants
    (workspace_id,user_id,assignment_id,task_id,granted_by,status,revoked_by,revoked_at,revoked_reason)
  VALUES (
    v_driver_grant.workspace_id,v_driver_grant.user_id,v_driver_grant.assignment_id,
    _task_id,v_user,'active',NULL,NULL,NULL
  )
  ON CONFLICT (workspace_id,user_id,assignment_id,task_id) DO UPDATE
    SET status='active',granted_by=EXCLUDED.granted_by,granted_at=clock_timestamp(),
        revoked_by=NULL,revoked_at=NULL,revoked_reason=NULL
  RETURNING id INTO v_id;

  INSERT INTO private.fleet_driver_portal_task_events(grant_id,workspace_id,actor_id,event_type)
  VALUES (v_id,v_driver_grant.workspace_id,v_user,'published');
  RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fleet_portal_list_published_tasks(_workspace_id uuid)
RETURNS TABLE(
  grant_id uuid,task_id uuid,driver_email text,vehicle_name text,
  title text,description text,due_date date,priority text,task_status text,
  grant_status text,acknowledged_at timestamptz,acknowledgement_note text
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE v_user uuid:=auth.uid();
BEGIN
  IF v_user IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.workspaces w WHERE w.id=_workspace_id AND w.user_id=v_user
  ) OR NOT private.fleet_has_capability(_workspace_id,'manage_fleet') THEN
    RAISE EXCEPTION 'Sem autorização para consultar tarefas publicadas' USING ERRCODE='42501';
  END IF;
  RETURN QUERY
  SELECT g.id,g.task_id,u.email::text,asset.display_name::text,t.title,t.description,
    t.due_date,t.priority,t.status,g.status,ack.acknowledged_at,ack.note
  FROM private.fleet_driver_portal_task_grants g
  JOIN auth.users u ON u.id=g.user_id
  JOIN public.fleet_assignments a ON a.id=g.assignment_id AND a.workspace_id=g.workspace_id
  JOIN public.fleet_assets asset ON asset.id=a.asset_id AND asset.workspace_id=a.workspace_id
  JOIN public.core_tasks t ON t.id=g.task_id AND t.workspace_id=g.workspace_id
  LEFT JOIN private.fleet_driver_portal_task_acknowledgements ack ON ack.grant_id=g.id
  WHERE g.workspace_id=_workspace_id
  ORDER BY g.granted_at DESC;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fleet_portal_revoke_task(_grant_id uuid,_reason text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE v_user uuid:=auth.uid(); v_grant private.fleet_driver_portal_task_grants%ROWTYPE;
BEGIN
  IF v_user IS NULL OR length(btrim(coalesce(_reason,''))) NOT BETWEEN 3 AND 1000 THEN
    RAISE EXCEPTION 'Motivo de revogação inválido' USING ERRCODE='22023';
  END IF;
  SELECT * INTO v_grant FROM private.fleet_driver_portal_task_grants
  WHERE id=_grant_id FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS (
    SELECT 1 FROM public.workspaces w WHERE w.id=v_grant.workspace_id AND w.user_id=v_user
  ) OR NOT private.fleet_has_capability(v_grant.workspace_id,'manage_fleet') THEN
    RAISE EXCEPTION 'Sem autorização para revogar esta tarefa' USING ERRCODE='42501';
  END IF;
  IF v_grant.status='revoked' THEN RETURN true; END IF;
  UPDATE private.fleet_driver_portal_task_grants
  SET status='revoked',revoked_by=v_user,revoked_at=clock_timestamp(),revoked_reason=btrim(_reason)
  WHERE id=_grant_id;
  INSERT INTO private.fleet_driver_portal_task_events(grant_id,workspace_id,actor_id,event_type,reason)
  VALUES (_grant_id,v_grant.workspace_id,v_user,'revoked',btrim(_reason));
  RETURN true;
END;
$function$;

-- A revogação da relação externa também invalida todas as tarefas publicadas.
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
  v_actor uuid:=auth.uid();
  v_owner uuid;
  v_membership private.fkt_portal_memberships%ROWTYPE;
  v_grant private.fleet_driver_portal_grants%ROWTYPE;
  v_task_grant private.fleet_driver_portal_task_grants%ROWTYPE;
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
  SELECT * INTO v_membership FROM private.fkt_portal_memberships
  WHERE workspace_id=_workspace_id AND user_id=_user_id FOR UPDATE;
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
    VALUES (_workspace_id,v_grant.id,'access_revoked',v_actor,_user_id,
      v_grant.assignment_id,left('Relação externa revogada: '||btrim(_reason),1000));
  END LOOP;

  FOR v_task_grant IN
    UPDATE private.fleet_driver_portal_task_grants
    SET status='revoked',revoked_by=v_actor,revoked_at=clock_timestamp(),
        revoked_reason=left('Relação externa revogada: '||btrim(_reason),1000)
    WHERE workspace_id=_workspace_id AND user_id=_user_id AND status='active'
    RETURNING *
  LOOP
    INSERT INTO private.fleet_driver_portal_task_events
      (grant_id,workspace_id,actor_id,event_type,reason)
    VALUES (v_task_grant.id,_workspace_id,v_actor,'revoked',
      left('Relação externa revogada: '||btrim(_reason),1000));
  END LOOP;
  RETURN true;
END;
$function$;
REVOKE ALL ON FUNCTION public.revoke_fkt_portal_membership(uuid,uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.revoke_fkt_portal_membership(uuid,uuid,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.fleet_portal_my_tasks()
RETURNS TABLE(
  grant_id uuid,assignment_id uuid,vehicle_name text,task_id uuid,title text,
  description text,due_date date,priority text,task_status text,
  acknowledged_at timestamptz,acknowledgement_note text
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
  SELECT g.id,g.assignment_id,asset.display_name::text,t.id,t.title,t.description,
    t.due_date,t.priority,t.status,ack.acknowledged_at,ack.note
  FROM private.fleet_driver_portal_task_grants g
  JOIN private.fkt_portal_memberships m
    ON m.workspace_id=g.workspace_id AND m.user_id=g.user_id AND m.status='active'
  JOIN private.fkt_portal_identity_links l
    ON l.workspace_id=g.workspace_id AND l.user_id=g.user_id
      AND l.person_entity_id=(SELECT a.person_entity_id FROM public.fleet_assignments a WHERE a.id=g.assignment_id)
      AND l.revoked_at IS NULL
  JOIN private.fleet_driver_portal_grants fg
    ON fg.workspace_id=g.workspace_id AND fg.user_id=g.user_id
      AND fg.assignment_id=g.assignment_id AND fg.status='active'
  JOIN public.fleet_assignments a
    ON a.id=g.assignment_id AND a.workspace_id=g.workspace_id
      AND a.person_entity_id=l.person_entity_id AND a.status='active'
      AND a.starts_at<=clock_timestamp() AND (a.ends_at IS NULL OR a.ends_at>clock_timestamp())
  JOIN public.fleet_assets asset
    ON asset.id=a.asset_id AND asset.workspace_id=a.workspace_id
      AND asset.asset_type='vehicle' AND asset.status='active'
  JOIN public.workspace_modules wm
    ON wm.workspace_id=g.workspace_id AND wm.module_slug='fleet' AND wm.is_active
  JOIN public.core_tasks t ON t.id=g.task_id AND t.workspace_id=g.workspace_id
  LEFT JOIN private.fleet_driver_portal_task_acknowledgements ack ON ack.grant_id=g.id
  WHERE g.user_id=auth.uid() AND g.status='active'
  ORDER BY t.due_date NULLS LAST,g.granted_at DESC;
$function$;

CREATE OR REPLACE FUNCTION public.fleet_portal_acknowledge_task(_grant_id uuid,_note text DEFAULT NULL)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE v_user uuid:=auth.uid(); v_grant private.fleet_driver_portal_task_grants%ROWTYPE;
BEGIN
  IF v_user IS NULL OR (_note IS NOT NULL AND length(btrim(_note))>2000) THEN
    RAISE EXCEPTION 'Confirmação inválida' USING ERRCODE='22023';
  END IF;
  SELECT * INTO v_grant FROM private.fleet_driver_portal_task_grants
  WHERE id=_grant_id AND user_id=v_user AND status='active';
  IF NOT FOUND OR NOT EXISTS (
    SELECT 1 FROM private.fkt_portal_memberships m
    JOIN private.fkt_portal_identity_links l
      ON l.workspace_id=m.workspace_id AND l.user_id=m.user_id AND l.revoked_at IS NULL
    JOIN private.fleet_driver_portal_grants fg
      ON fg.workspace_id=m.workspace_id AND fg.user_id=m.user_id
      AND fg.assignment_id=v_grant.assignment_id AND fg.status='active'
    JOIN public.fleet_assignments a
      ON a.id=v_grant.assignment_id AND a.workspace_id=m.workspace_id
      AND a.person_entity_id=l.person_entity_id AND a.assignment_type='operator'
      AND a.status='active' AND a.starts_at<=clock_timestamp()
      AND (a.ends_at IS NULL OR a.ends_at>clock_timestamp())
    JOIN public.fleet_assets asset
      ON asset.id=a.asset_id AND asset.workspace_id=a.workspace_id
      AND asset.asset_type='vehicle' AND asset.status='active'
    JOIN public.workspace_modules wm
      ON wm.workspace_id=m.workspace_id AND wm.module_slug='fleet' AND wm.is_active
    WHERE m.workspace_id=v_grant.workspace_id AND m.user_id=v_user AND m.status='active'
  ) THEN
    RAISE EXCEPTION 'Sem autorização para confirmar esta tarefa' USING ERRCODE='42501';
  END IF;

  INSERT INTO private.fleet_driver_portal_task_acknowledgements
    (grant_id,workspace_id,user_id,note)
  VALUES (_grant_id,v_grant.workspace_id,v_user,nullif(btrim(coalesce(_note,'')),''))
  ON CONFLICT (grant_id) DO NOTHING;
  INSERT INTO private.fleet_driver_portal_task_events(grant_id,workspace_id,actor_id,event_type)
  SELECT _grant_id,v_grant.workspace_id,v_user,'acknowledged'
  WHERE NOT EXISTS (
    SELECT 1 FROM private.fleet_driver_portal_task_events
    WHERE grant_id=_grant_id AND event_type='acknowledged'
  );
  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.fleet_portal_driver_task_options(uuid,uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.fleet_portal_publish_task(uuid,uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.fleet_portal_list_published_tasks(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.fleet_portal_revoke_task(uuid,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.fleet_portal_my_tasks() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.fleet_portal_acknowledge_task(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fleet_portal_driver_task_options(uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fleet_portal_publish_task(uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fleet_portal_list_published_tasks(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fleet_portal_revoke_task(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fleet_portal_my_tasks() TO authenticated;
GRANT EXECUTE ON FUNCTION public.fleet_portal_acknowledge_task(uuid,text) TO authenticated;


-- Backfill task grants for memberships revoked before this migration.
WITH revoked_task_grants AS (
  UPDATE private.fleet_driver_portal_task_grants tg
  SET status='revoked',
      revoked_by=coalesce(m.revoked_by,w.user_id),
      revoked_at=coalesce(m.revoked_at,clock_timestamp()),
      revoked_reason=left('Relação externa revogada: '||coalesce(m.revoked_reason,'revogação anterior'),1000)
  FROM private.fkt_portal_memberships m
  JOIN public.workspaces w ON w.id=m.workspace_id
  WHERE m.workspace_id=tg.workspace_id AND m.user_id=tg.user_id
    AND m.status='revoked' AND tg.status='active'
  RETURNING tg.*
)
INSERT INTO private.fleet_driver_portal_task_events
  (grant_id,workspace_id,actor_id,event_type,reason)
SELECT id,workspace_id,revoked_by,'revoked',revoked_reason
FROM revoked_task_grants;


COMMIT;

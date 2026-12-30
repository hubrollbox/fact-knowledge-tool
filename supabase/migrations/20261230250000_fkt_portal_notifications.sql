BEGIN;

CREATE TABLE private.fkt_portal_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  assignment_id uuid NOT NULL REFERENCES public.fleet_assignments(id) ON DELETE RESTRICT,
  source_type text NOT NULL CHECK (source_type IN ('task','checklist','incident')),
  source_id uuid NOT NULL,
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 180),
  body text CHECK (body IS NULL OR length(body)<=5000),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  read_at timestamptz
);
CREATE INDEX fkt_portal_notifications_user_created_idx
  ON private.fkt_portal_notifications(user_id,created_at DESC);
ALTER TABLE private.fkt_portal_notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.fkt_portal_notifications FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.notify_fkt_portal_task_publication()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE v_title text;
BEGIN
  SELECT title INTO v_title FROM public.core_tasks WHERE id=NEW.task_id AND workspace_id=NEW.workspace_id;
  INSERT INTO private.fkt_portal_notifications
    (workspace_id,user_id,assignment_id,source_type,source_id,title,body)
  SELECT NEW.workspace_id,NEW.user_id,NEW.assignment_id,'task',NEW.id,
    'Nova tarefa publicada',coalesce(nullif(btrim(v_title),''),'Foi publicada uma tarefa para a sua afectação.');
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.notify_fkt_portal_task_publication() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER fleet_portal_task_notification
AFTER INSERT ON private.fleet_driver_portal_task_grants
FOR EACH ROW EXECUTE FUNCTION private.notify_fkt_portal_task_publication();

CREATE OR REPLACE FUNCTION private.notify_fkt_portal_checklist_assignment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  INSERT INTO private.fkt_portal_notifications
    (workspace_id,user_id,assignment_id,source_type,source_id,title,body)
  VALUES (NEW.workspace_id,NEW.user_id,NEW.assignment_id,'checklist',NEW.id,
    'Novo checklist atribuído',NEW.title);
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.notify_fkt_portal_checklist_assignment() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER fleet_portal_checklist_notification
AFTER INSERT ON private.fleet_driver_portal_checklists
FOR EACH ROW EXECUTE FUNCTION private.notify_fkt_portal_checklist_assignment();

CREATE OR REPLACE FUNCTION private.notify_fkt_portal_incident_update()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE v_body text;
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status OR NEW.manager_response IS DISTINCT FROM OLD.manager_response THEN
    v_body := coalesce(nullif(btrim(NEW.manager_response),''),CASE NEW.status
      WHEN 'received' THEN 'A ocorrência foi recebida.'
      WHEN 'in_review' THEN 'A ocorrência está em análise.'
      WHEN 'resolved' THEN 'A ocorrência foi resolvida.'
      WHEN 'closed' THEN 'A ocorrência foi encerrada.'
      ELSE 'A ocorrência foi actualizada.' END);
    INSERT INTO private.fkt_portal_notifications
      (workspace_id,user_id,assignment_id,source_type,source_id,title,body)
    VALUES (NEW.workspace_id,NEW.user_id,NEW.assignment_id,'incident',NEW.id,
      'Actualização de ocorrência',v_body);
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.notify_fkt_portal_incident_update() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER fleet_portal_incident_notification
AFTER UPDATE OF status,manager_response ON private.fleet_driver_portal_incidents
FOR EACH ROW EXECUTE FUNCTION private.notify_fkt_portal_incident_update();

-- Preserve visibility of portal work that existed before this inbox migration.
INSERT INTO private.fkt_portal_notifications
  (workspace_id,user_id,assignment_id,source_type,source_id,title,body,created_at)
SELECT tg.workspace_id,tg.user_id,tg.assignment_id,'task',tg.id,
  'Nova tarefa publicada',coalesce(nullif(btrim(t.title),''),'Foi publicada uma tarefa para a sua afectação.'),
  tg.granted_at
FROM private.fleet_driver_portal_task_grants tg
JOIN public.core_tasks t ON t.id=tg.task_id AND t.workspace_id=tg.workspace_id
WHERE tg.status='active'
  AND NOT EXISTS (
    SELECT 1 FROM private.fkt_portal_notifications n
    WHERE n.source_type='task' AND n.source_id=tg.id
  );

INSERT INTO private.fkt_portal_notifications
  (workspace_id,user_id,assignment_id,source_type,source_id,title,body,created_at)
SELECT c.workspace_id,c.user_id,c.assignment_id,'checklist',c.id,
  'Novo checklist atribuído',c.title,c.created_at
FROM private.fleet_driver_portal_checklists c
WHERE c.status IN ('assigned','completed')
  AND NOT EXISTS (
    SELECT 1 FROM private.fkt_portal_notifications n
    WHERE n.source_type='checklist' AND n.source_id=c.id
  );

INSERT INTO private.fkt_portal_notifications
  (workspace_id,user_id,assignment_id,source_type,source_id,title,body,created_at)
SELECT i.workspace_id,i.user_id,i.assignment_id,'incident',i.id,
  'Actualização de ocorrência',
  coalesce(nullif(btrim(i.manager_response),''),CASE i.status
    WHEN 'received' THEN 'A ocorrência foi recebida.'
    WHEN 'in_review' THEN 'A ocorrência está em análise.'
    WHEN 'resolved' THEN 'A ocorrência foi resolvida.'
    WHEN 'closed' THEN 'A ocorrência foi encerrada.'
    ELSE 'A ocorrência foi actualizada.' END),
  i.updated_at
FROM private.fleet_driver_portal_incidents i
WHERE (i.status<>'received' OR i.manager_response IS NOT NULL)
  AND NOT EXISTS (
    SELECT 1 FROM private.fkt_portal_notifications n
    WHERE n.source_type='incident' AND n.source_id=i.id
  );

CREATE OR REPLACE FUNCTION public.fleet_portal_my_notifications()
RETURNS TABLE(
  notification_id uuid,workspace_id uuid,assignment_id uuid,workspace_name text,vehicle_name text,source_type text,
  source_id uuid,title text,body text,created_at timestamptz,read_at timestamptz
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
  SELECT n.id,n.workspace_id,n.assignment_id,w.name::text,asset.display_name::text,
    n.source_type,n.source_id,n.title,n.body,n.created_at,n.read_at
  FROM private.fkt_portal_notifications n
  JOIN private.fkt_portal_memberships m
    ON m.workspace_id=n.workspace_id AND m.user_id=n.user_id AND m.status='active'
  JOIN private.fleet_driver_portal_grants g
    ON g.workspace_id=n.workspace_id AND g.user_id=n.user_id
      AND g.assignment_id=n.assignment_id AND g.status='active'
  JOIN private.fkt_portal_identity_links l
    ON l.workspace_id=n.workspace_id AND l.user_id=n.user_id
      AND l.person_entity_id=g.person_entity_id AND l.revoked_at IS NULL
  JOIN public.fleet_assignments a
    ON a.id=n.assignment_id AND a.workspace_id=n.workspace_id
      AND a.person_entity_id=l.person_entity_id AND a.assignment_type='operator'
      AND a.status='active' AND a.starts_at<=clock_timestamp()
      AND (a.ends_at IS NULL OR a.ends_at>clock_timestamp())
  JOIN public.fleet_assets asset
    ON asset.id=a.asset_id AND asset.workspace_id=a.workspace_id
      AND asset.asset_type='vehicle' AND asset.status='active'
  JOIN public.workspace_modules wm
    ON wm.workspace_id=n.workspace_id AND wm.module_slug='fleet' AND wm.is_active
  JOIN public.workspaces w ON w.id=n.workspace_id
  WHERE n.user_id=auth.uid()
    AND (
      (n.source_type='task' AND EXISTS (
        SELECT 1 FROM private.fleet_driver_portal_task_grants tg
        WHERE tg.id=n.source_id AND tg.workspace_id=n.workspace_id
          AND tg.user_id=n.user_id AND tg.assignment_id=n.assignment_id AND tg.status='active'
      ))
      OR (n.source_type='checklist' AND EXISTS (
        SELECT 1 FROM private.fleet_driver_portal_checklists c
        WHERE c.id=n.source_id AND c.workspace_id=n.workspace_id
          AND c.user_id=n.user_id AND c.assignment_id=n.assignment_id
          AND c.status IN ('assigned','completed')
      ))
      OR (n.source_type='incident' AND EXISTS (
        SELECT 1 FROM private.fleet_driver_portal_incidents i
        WHERE i.id=n.source_id AND i.workspace_id=n.workspace_id
          AND i.user_id=n.user_id AND i.assignment_id=n.assignment_id
      ))
    )
  ORDER BY n.created_at DESC;
$function$;

CREATE OR REPLACE FUNCTION public.fleet_portal_mark_notification_read(_notification_id uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE v_user uuid:=auth.uid();
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'É necessário iniciar sessão' USING ERRCODE='42501';
  END IF;
  UPDATE private.fkt_portal_notifications n
  SET read_at=coalesce(read_at,clock_timestamp())
  WHERE n.id=_notification_id AND n.user_id=v_user
    AND EXISTS (
      SELECT 1 FROM private.fkt_portal_memberships m
      JOIN private.fkt_portal_identity_links l
        ON l.workspace_id=m.workspace_id AND l.user_id=m.user_id AND l.revoked_at IS NULL
      JOIN private.fleet_driver_portal_grants g
        ON g.workspace_id=m.workspace_id AND g.user_id=m.user_id
          AND g.assignment_id=n.assignment_id AND g.status='active'
      JOIN public.fleet_assignments a
        ON a.id=n.assignment_id AND a.workspace_id=m.workspace_id
          AND a.person_entity_id=l.person_entity_id AND a.assignment_type='operator'
          AND a.status='active' AND a.starts_at<=clock_timestamp()
          AND (a.ends_at IS NULL OR a.ends_at>clock_timestamp())
      JOIN public.fleet_assets asset
        ON asset.id=a.asset_id AND asset.workspace_id=a.workspace_id
          AND asset.asset_type='vehicle' AND asset.status='active'
      JOIN public.workspace_modules wm
        ON wm.workspace_id=m.workspace_id AND wm.module_slug='fleet' AND wm.is_active
      WHERE m.workspace_id=n.workspace_id AND m.user_id=v_user AND m.status='active'
    )
    AND (
      (n.source_type='task' AND EXISTS (
        SELECT 1 FROM private.fleet_driver_portal_task_grants tg
        WHERE tg.id=n.source_id AND tg.workspace_id=n.workspace_id
          AND tg.user_id=n.user_id AND tg.assignment_id=n.assignment_id AND tg.status='active'
      ))
      OR (n.source_type='checklist' AND EXISTS (
        SELECT 1 FROM private.fleet_driver_portal_checklists c
        WHERE c.id=n.source_id AND c.workspace_id=n.workspace_id
          AND c.user_id=n.user_id AND c.assignment_id=n.assignment_id
          AND c.status IN ('assigned','completed')
      ))
      OR (n.source_type='incident' AND EXISTS (
        SELECT 1 FROM private.fleet_driver_portal_incidents i WHERE i.id=n.source_id AND i.workspace_id=n.workspace_id
          AND i.user_id=n.user_id AND i.assignment_id=n.assignment_id
      ))
    );
  RETURN FOUND;
END;
$function$;

REVOKE ALL ON FUNCTION public.fleet_portal_my_notifications() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.fleet_portal_mark_notification_read(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fleet_portal_my_notifications() TO authenticated;
GRANT EXECUTE ON FUNCTION public.fleet_portal_mark_notification_read(uuid) TO authenticated;

COMMIT;

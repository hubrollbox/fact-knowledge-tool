BEGIN;

CREATE TABLE private.fleet_driver_portal_instructions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  assignment_id uuid NOT NULL REFERENCES public.fleet_assignments(id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 180),
  body text NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 5000),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','acknowledged','revoked')),
  published_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  published_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  acknowledged_at timestamptz,
  acknowledgement_note text CHECK (acknowledgement_note IS NULL OR length(acknowledgement_note)<=2000),
  revoked_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  revoked_at timestamptz,
  revoked_reason text,
  CONSTRAINT fleet_driver_portal_instruction_lifecycle CHECK (
    (status IN ('active','acknowledged') AND revoked_by IS NULL AND revoked_at IS NULL AND revoked_reason IS NULL)
    OR (status='revoked' AND revoked_by IS NOT NULL AND revoked_at IS NOT NULL
      AND length(btrim(coalesce(revoked_reason,''))) BETWEEN 3 AND 1000)
  ),
  CONSTRAINT fleet_driver_portal_instruction_ack CHECK (
    (status='active' AND acknowledged_at IS NULL)
    OR (status IN ('acknowledged','revoked') AND
      (acknowledged_at IS NOT NULL OR status='revoked'))
  )
);
CREATE INDEX fleet_driver_portal_instructions_driver_idx
  ON private.fleet_driver_portal_instructions(workspace_id,user_id,assignment_id,status,published_at DESC);
ALTER TABLE private.fleet_driver_portal_instructions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.fleet_driver_portal_instructions FROM PUBLIC,anon,authenticated,service_role;

CREATE TABLE private.fleet_driver_portal_instruction_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  instruction_id uuid NOT NULL REFERENCES private.fleet_driver_portal_instructions(id) ON DELETE RESTRICT,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  event_type text NOT NULL CHECK (event_type IN ('published','acknowledged','revoked')),
  reason text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE private.fleet_driver_portal_instruction_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.fleet_driver_portal_instruction_events FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.prevent_fleet_driver_portal_instruction_event_mutation()
RETURNS trigger LANGUAGE plpgsql SET search_path = ''
AS $function$
BEGIN
  RAISE EXCEPTION 'O histórico de instruções do Portal do Motorista é append-only' USING ERRCODE='42501';
END;
$function$;
REVOKE ALL ON FUNCTION private.prevent_fleet_driver_portal_instruction_event_mutation() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER fleet_driver_portal_instruction_events_append_only
BEFORE UPDATE OR DELETE ON private.fleet_driver_portal_instruction_events
FOR EACH ROW EXECUTE FUNCTION private.prevent_fleet_driver_portal_instruction_event_mutation();

CREATE OR REPLACE FUNCTION private.revoke_fleet_driver_portal_instructions_on_access_revocation()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE v_instruction private.fleet_driver_portal_instructions%ROWTYPE;
BEGIN
  IF NEW.status='revoked' AND OLD.status<>'revoked' THEN
    FOR v_instruction IN
      UPDATE private.fleet_driver_portal_instructions
      SET status='revoked',revoked_by=NEW.revoked_by,revoked_at=clock_timestamp(),
          revoked_reason=left('Acesso do motorista revogado: '||coalesce(NEW.revoked_reason,'sem motivo'),1000)
      WHERE workspace_id=NEW.workspace_id AND user_id=NEW.user_id
        AND assignment_id=NEW.assignment_id AND status IN ('active','acknowledged')
      RETURNING *
    LOOP
      INSERT INTO private.fleet_driver_portal_instruction_events
        (instruction_id,workspace_id,actor_id,event_type,reason)
      VALUES (v_instruction.id,NEW.workspace_id,coalesce(NEW.revoked_by,NEW.granted_by),
        'revoked',v_instruction.revoked_reason);
    END LOOP;
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.revoke_fleet_driver_portal_instructions_on_access_revocation() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER fleet_driver_portal_instructions_access_revocation
AFTER UPDATE OF status ON private.fleet_driver_portal_grants
FOR EACH ROW EXECUTE FUNCTION private.revoke_fleet_driver_portal_instructions_on_access_revocation();

CREATE OR REPLACE FUNCTION public.fleet_portal_publish_instruction(
  _driver_grant_id uuid,_title text,_body text
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE v_user uuid:=auth.uid(); v_grant private.fleet_driver_portal_grants%ROWTYPE; v_id uuid;
BEGIN
  IF v_user IS NULL OR length(btrim(coalesce(_title,''))) NOT BETWEEN 1 AND 180
    OR length(btrim(coalesce(_body,''))) NOT BETWEEN 1 AND 5000 THEN
    RAISE EXCEPTION 'Título ou conteúdo da instrução inválidos' USING ERRCODE='22023';
  END IF;
  SELECT * INTO v_grant FROM private.fleet_driver_portal_grants
  WHERE id=_driver_grant_id AND status='active' FOR SHARE;
  IF NOT FOUND OR NOT EXISTS (
    SELECT 1 FROM public.workspaces w
    WHERE w.id=v_grant.workspace_id AND w.user_id=v_user
  ) OR NOT private.fleet_has_capability(v_grant.workspace_id,'manage_fleet')
    OR NOT EXISTS (
      SELECT 1 FROM public.workspace_modules wm
      WHERE wm.workspace_id=v_grant.workspace_id AND wm.module_slug='fleet' AND wm.is_active
    )
    OR NOT EXISTS (
      SELECT 1 FROM private.fkt_portal_memberships m
      JOIN private.fkt_portal_identity_links l
        ON l.workspace_id=m.workspace_id AND l.user_id=m.user_id
        AND l.person_entity_id=v_grant.person_entity_id AND l.revoked_at IS NULL
      WHERE m.workspace_id=v_grant.workspace_id AND m.user_id=v_grant.user_id AND m.status='active'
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
    RAISE EXCEPTION 'Sem autorização ou afectação inválida para publicar instrução' USING ERRCODE='42501';
  END IF;
  INSERT INTO private.fleet_driver_portal_instructions
    (workspace_id,user_id,assignment_id,title,body,published_by)
  VALUES (v_grant.workspace_id,v_grant.user_id,v_grant.assignment_id,btrim(_title),btrim(_body),v_user)
  RETURNING id INTO v_id;
  INSERT INTO private.fleet_driver_portal_instruction_events
    (instruction_id,workspace_id,actor_id,event_type)
  VALUES (v_id,v_grant.workspace_id,v_user,'published');
  RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fleet_portal_list_instructions(_workspace_id uuid)
RETURNS TABLE(
  instruction_id uuid,user_id uuid,driver_email text,vehicle_name text,
  title text,body text,status text,published_at timestamptz,
  acknowledged_at timestamptz,acknowledgement_note text
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE v_user uuid:=auth.uid();
BEGIN
  IF v_user IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.workspaces w WHERE w.id=_workspace_id AND w.user_id=v_user
  ) OR NOT private.fleet_has_capability(_workspace_id,'manage_fleet')
    OR NOT EXISTS (
      SELECT 1 FROM public.workspace_modules wm
      WHERE wm.workspace_id=_workspace_id AND wm.module_slug='fleet' AND wm.is_active
    ) THEN
    RAISE EXCEPTION 'Sem autorização para consultar instruções do Portal' USING ERRCODE='42501';
  END IF;
  RETURN QUERY
  SELECT i.id,i.user_id,u.email::text,asset.display_name::text,i.title,i.body,i.status,
    i.published_at,i.acknowledged_at,i.acknowledgement_note
  FROM private.fleet_driver_portal_instructions i
  JOIN auth.users u ON u.id=i.user_id
  JOIN public.fleet_assignments a ON a.id=i.assignment_id AND a.workspace_id=i.workspace_id
  JOIN public.fleet_assets asset ON asset.id=a.asset_id AND asset.workspace_id=a.workspace_id
  WHERE i.workspace_id=_workspace_id
  ORDER BY i.published_at DESC;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fleet_portal_my_instructions()
RETURNS TABLE(
  instruction_id uuid,workspace_id uuid,assignment_id uuid,title text,body text,
  status text,published_at timestamptz,acknowledged_at timestamptz,acknowledgement_note text
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
  SELECT i.id,i.workspace_id,i.assignment_id,i.title,i.body,i.status,
    i.published_at,i.acknowledged_at,i.acknowledgement_note
  FROM private.fleet_driver_portal_instructions i
  JOIN private.fkt_portal_memberships m
    ON m.workspace_id=i.workspace_id AND m.user_id=i.user_id AND m.status='active'
  JOIN private.fleet_driver_portal_grants g
    ON g.workspace_id=i.workspace_id AND g.user_id=i.user_id
      AND g.assignment_id=i.assignment_id AND g.status='active'
  JOIN private.fkt_portal_identity_links l
    ON l.workspace_id=i.workspace_id AND l.user_id=i.user_id
      AND l.person_entity_id=g.person_entity_id AND l.revoked_at IS NULL
  JOIN public.fleet_assignments a
    ON a.id=i.assignment_id AND a.workspace_id=i.workspace_id
      AND a.person_entity_id=l.person_entity_id AND a.assignment_type='operator'
      AND a.status='active' AND a.starts_at<=clock_timestamp()
      AND (a.ends_at IS NULL OR a.ends_at>clock_timestamp())
  JOIN public.fleet_assets asset
    ON asset.id=a.asset_id AND asset.workspace_id=a.workspace_id
      AND asset.asset_type='vehicle' AND asset.status='active'
  JOIN public.workspace_modules wm
    ON wm.workspace_id=i.workspace_id AND wm.module_slug='fleet' AND wm.is_active
  WHERE i.user_id=auth.uid() AND i.status IN ('active','acknowledged')
  ORDER BY i.published_at DESC;
$function$;

CREATE OR REPLACE FUNCTION public.fleet_portal_acknowledge_instruction(_instruction_id uuid,_note text DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE v_user uuid:=auth.uid(); v_instruction private.fleet_driver_portal_instructions%ROWTYPE;
BEGIN
  IF v_user IS NULL OR (_note IS NOT NULL AND length(btrim(_note))>2000) THEN
    RAISE EXCEPTION 'Confirmação inválida' USING ERRCODE='22023';
  END IF;
  SELECT * INTO v_instruction FROM private.fleet_driver_portal_instructions
  WHERE id=_instruction_id AND user_id=v_user AND status='active' FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS (
    SELECT 1 FROM private.fkt_portal_memberships m
    JOIN private.fkt_portal_identity_links l
      ON l.workspace_id=m.workspace_id AND l.user_id=m.user_id AND l.revoked_at IS NULL
    JOIN private.fleet_driver_portal_grants g
      ON g.workspace_id=m.workspace_id AND g.user_id=m.user_id
        AND g.assignment_id=v_instruction.assignment_id AND g.status='active'
        AND g.person_entity_id=l.person_entity_id
    JOIN public.fleet_assignments a
      ON a.id=v_instruction.assignment_id AND a.workspace_id=m.workspace_id
        AND a.person_entity_id=l.person_entity_id AND a.assignment_type='operator'
        AND a.status='active' AND a.starts_at<=clock_timestamp()
        AND (a.ends_at IS NULL OR a.ends_at>clock_timestamp())
    JOIN public.fleet_assets asset
      ON asset.id=a.asset_id AND asset.workspace_id=a.workspace_id
        AND asset.asset_type='vehicle' AND asset.status='active'
    JOIN public.workspace_modules wm
      ON wm.workspace_id=m.workspace_id AND wm.module_slug='fleet' AND wm.is_active
    WHERE m.workspace_id=v_instruction.workspace_id AND m.user_id=v_user AND m.status='active'
  ) THEN
    RAISE EXCEPTION 'Sem autorização para confirmar esta instrução' USING ERRCODE='42501';
  END IF;
  UPDATE private.fleet_driver_portal_instructions
  SET status='acknowledged',acknowledged_at=clock_timestamp(),
      acknowledgement_note=nullif(btrim(coalesce(_note,'')),'')
  WHERE id=_instruction_id;
  INSERT INTO private.fleet_driver_portal_instruction_events
    (instruction_id,workspace_id,actor_id,event_type)
  VALUES (_instruction_id,v_instruction.workspace_id,v_user,'acknowledged');
  RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fleet_portal_revoke_instruction(_instruction_id uuid,_reason text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE v_user uuid:=auth.uid(); v_instruction private.fleet_driver_portal_instructions%ROWTYPE;
BEGIN
  IF v_user IS NULL OR length(btrim(coalesce(_reason,''))) NOT BETWEEN 3 AND 1000 THEN
    RAISE EXCEPTION 'Motivo de revogação inválido' USING ERRCODE='22023';
  END IF;
  SELECT * INTO v_instruction FROM private.fleet_driver_portal_instructions
  WHERE id=_instruction_id FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS (
    SELECT 1 FROM public.workspaces w WHERE w.id=v_instruction.workspace_id AND w.user_id=v_user
  ) OR NOT private.fleet_has_capability(v_instruction.workspace_id,'manage_fleet') THEN
    RAISE EXCEPTION 'Sem autorização para retirar esta instrução' USING ERRCODE='42501';
  END IF;
  IF v_instruction.status='revoked' THEN RETURN true; END IF;
  UPDATE private.fleet_driver_portal_instructions
  SET status='revoked',revoked_by=v_user,revoked_at=clock_timestamp(),revoked_reason=btrim(_reason)
  WHERE id=_instruction_id;
  INSERT INTO private.fleet_driver_portal_instruction_events
    (instruction_id,workspace_id,actor_id,event_type,reason)
  VALUES (_instruction_id,v_instruction.workspace_id,v_user,'revoked',btrim(_reason));
  RETURN true;
END;
$function$;

ALTER TABLE private.fkt_portal_notifications DROP CONSTRAINT fkt_portal_notifications_source_type_check;
ALTER TABLE private.fkt_portal_notifications
  ADD CONSTRAINT fkt_portal_notifications_source_type_check
  CHECK (source_type IN ('task','checklist','incident','instruction'));

CREATE OR REPLACE FUNCTION private.notify_fkt_portal_instruction_publication()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  INSERT INTO private.fkt_portal_notifications
    (workspace_id,user_id,assignment_id,source_type,source_id,title,body)
  VALUES (NEW.workspace_id,NEW.user_id,NEW.assignment_id,'instruction',NEW.id,
    'Nova instrução publicada',NEW.title);
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.notify_fkt_portal_instruction_publication() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER fleet_portal_instruction_notification
AFTER INSERT ON private.fleet_driver_portal_instructions
FOR EACH ROW EXECUTE FUNCTION private.notify_fkt_portal_instruction_publication();

-- A validação da notificação confirma que a instrução continua activa e pertence ao mesmo contexto.
CREATE OR REPLACE FUNCTION private.portal_notification_instruction_is_visible(
  _notification_id uuid,_user_id uuid,_workspace_id uuid,_assignment_id uuid
)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM private.fleet_driver_portal_instructions i
    WHERE i.id=(SELECT n.source_id FROM private.fkt_portal_notifications n
      WHERE n.id=_notification_id AND n.user_id=_user_id
        AND n.workspace_id=_workspace_id AND n.assignment_id=_assignment_id
        AND n.source_type='instruction')
      AND i.workspace_id=_workspace_id AND i.user_id=_user_id
      AND i.assignment_id=_assignment_id AND i.status IN ('active','acknowledged')
  );
$function$;
REVOKE ALL ON FUNCTION private.portal_notification_instruction_is_visible(uuid,uuid,uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;

-- Extend the notification reader with an instruction-specific visibility predicate.
CREATE OR REPLACE FUNCTION public.fleet_portal_my_notifications()
RETURNS TABLE(
  notification_id uuid,workspace_id uuid,assignment_id uuid,workspace_name text,
  vehicle_name text,source_type text,source_id uuid,title text,body text,
  created_at timestamptz,read_at timestamptz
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
      OR (n.source_type='instruction' AND EXISTS (
        SELECT 1 FROM private.fleet_driver_portal_instructions i
        WHERE i.id=n.source_id AND i.workspace_id=n.workspace_id
          AND i.user_id=n.user_id AND i.assignment_id=n.assignment_id
          AND i.status IN ('active','acknowledged')
      ))
    )
  ORDER BY n.created_at DESC;
$function$;

CREATE OR REPLACE FUNCTION public.fleet_portal_mark_notification_read(_notification_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE v_user uuid:=auth.uid();
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'É necessário iniciar sessão' USING ERRCODE='42501'; END IF;
  UPDATE private.fkt_portal_notifications n SET read_at=coalesce(read_at,clock_timestamp())
  WHERE n.id=_notification_id AND n.user_id=v_user
    AND EXISTS (
      SELECT 1 FROM private.fkt_portal_memberships m
      JOIN private.fkt_portal_identity_links l
        ON l.workspace_id=m.workspace_id AND l.user_id=m.user_id AND l.revoked_at IS NULL
      JOIN private.fleet_driver_portal_grants g
        ON g.workspace_id=m.workspace_id AND g.user_id=m.user_id
          AND g.assignment_id=n.assignment_id AND g.status='active'
          AND g.person_entity_id=l.person_entity_id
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
      (n.source_type='task' AND EXISTS (SELECT 1 FROM private.fleet_driver_portal_task_grants x WHERE x.id=n.source_id AND x.workspace_id=n.workspace_id AND x.user_id=n.user_id AND x.assignment_id=n.assignment_id AND x.status='active'))
      OR (n.source_type='checklist' AND EXISTS (SELECT 1 FROM private.fleet_driver_portal_checklists x WHERE x.id=n.source_id AND x.workspace_id=n.workspace_id AND x.user_id=n.user_id AND x.assignment_id=n.assignment_id AND x.status IN ('assigned','completed')))
      OR (n.source_type='incident' AND EXISTS (SELECT 1 FROM private.fleet_driver_portal_incidents x WHERE x.id=n.source_id AND x.workspace_id=n.workspace_id AND x.user_id=n.user_id AND x.assignment_id=n.assignment_id))
      OR (n.source_type='instruction' AND EXISTS (SELECT 1 FROM private.fleet_driver_portal_instructions x WHERE x.id=n.source_id AND x.workspace_id=n.workspace_id AND x.user_id=n.user_id AND x.assignment_id=n.assignment_id AND x.status IN ('active','acknowledged')))
    );
  RETURN FOUND;
END;
$function$;

REVOKE ALL ON FUNCTION public.fleet_portal_publish_instruction(uuid,text,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.fleet_portal_list_instructions(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.fleet_portal_my_instructions() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.fleet_portal_acknowledge_instruction(uuid,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.fleet_portal_revoke_instruction(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fleet_portal_publish_instruction(uuid,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fleet_portal_list_instructions(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fleet_portal_my_instructions() TO authenticated;
GRANT EXECUTE ON FUNCTION public.fleet_portal_acknowledge_instruction(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fleet_portal_revoke_instruction(uuid,text) TO authenticated;

COMMIT;

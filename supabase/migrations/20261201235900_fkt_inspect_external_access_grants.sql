-- FKT Inspect: external invitations and audit-scoped grants.
-- This migration creates the authorization source; it does not expose audit data.
-- External read routes must additionally require a published submission/resource.

CREATE TABLE public.inspect_access_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  audit_id uuid NOT NULL,
  normalized_email text NOT NULL CHECK (
    normalized_email=lower(btrim(normalized_email))
    AND normalized_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
  ),
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  requested_permissions text[] NOT NULL CHECK (
    cardinality(requested_permissions) BETWEEN 1 AND 7
    AND requested_permissions <@ ARRAY[
      'view_published_summary','view_published_results','view_final_report',
      'view_published_evidence','view_assigned_actions',
      'respond_assigned_actions','upload_assigned_action_evidence'
    ]::text[]
  ),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','accepted','revoked','expired')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  accepted_at timestamptz NULL,
  accepted_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  consumed_at timestamptz NULL,
  revoked_at timestamptz NULL,
  revoked_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  revoked_reason text NULL,

  CONSTRAINT inspect_access_invitations_audit_org_fk
    FOREIGN KEY (audit_id,inspect_organisation_id)
    REFERENCES public.inspect_audits(id,inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_access_invitations_id_audit_org_unique
    UNIQUE (id,audit_id,inspect_organisation_id),
  CONSTRAINT inspect_access_invitations_lifecycle_check CHECK (
    (status='pending' AND accepted_at IS NULL AND accepted_by IS NULL
      AND consumed_at IS NULL AND revoked_at IS NULL AND revoked_by IS NULL
      AND revoked_reason IS NULL)
    OR
    (status='accepted' AND accepted_at IS NOT NULL AND accepted_by IS NOT NULL
      AND consumed_at IS NOT NULL AND revoked_at IS NULL AND revoked_by IS NULL
      AND revoked_reason IS NULL)
    OR
    (status='revoked' AND revoked_at IS NOT NULL AND revoked_by IS NOT NULL
      AND length(btrim(coalesce(revoked_reason,''))) BETWEEN 3 AND 1000)
    OR
    (status='expired' AND expires_at IS NOT NULL)
  )
);

CREATE UNIQUE INDEX inspect_access_invitations_pending_email_idx
  ON public.inspect_access_invitations(audit_id,normalized_email)
  WHERE status='pending';
CREATE INDEX inspect_access_invitations_audit_status_idx
  ON public.inspect_access_invitations(audit_id,status,created_at DESC);

CREATE TABLE public.inspect_access_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  audit_id uuid NOT NULL,
  invitation_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','revoked','expired')),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  accepted_at timestamptz NOT NULL DEFAULT now(),
  accepted_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  expires_at timestamptz NULL,
  revoked_at timestamptz NULL,
  revoked_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  revoked_reason text NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,

  CONSTRAINT inspect_access_grants_audit_org_fk
    FOREIGN KEY (audit_id,inspect_organisation_id)
    REFERENCES public.inspect_audits(id,inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_access_grants_invitation_fk
    FOREIGN KEY (invitation_id,audit_id,inspect_organisation_id)
    REFERENCES public.inspect_access_invitations(id,audit_id,inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_access_grants_id_audit_org_unique
    UNIQUE (id,audit_id,inspect_organisation_id),
  CONSTRAINT inspect_access_grants_audit_user_unique
    UNIQUE (audit_id,user_id),
  CONSTRAINT inspect_access_grants_lifecycle_check CHECK (
    (status='active' AND revoked_at IS NULL AND revoked_by IS NULL AND revoked_reason IS NULL)
    OR
    (status='revoked' AND revoked_at IS NOT NULL AND revoked_by IS NOT NULL
      AND length(btrim(coalesce(revoked_reason,''))) BETWEEN 3 AND 1000)
    OR
    (status='expired' AND expires_at IS NOT NULL
      AND revoked_at IS NULL AND revoked_by IS NULL AND revoked_reason IS NULL)
  ),
  CONSTRAINT inspect_access_grants_expiry_check
    CHECK (expires_at IS NULL OR expires_at > accepted_at)
);

CREATE INDEX inspect_access_grants_user_active_idx
  ON public.inspect_access_grants(user_id,audit_id,expires_at)
  WHERE status='active';

CREATE TABLE public.inspect_access_grant_permissions (
  grant_id uuid NOT NULL,
  audit_id uuid NOT NULL,
  inspect_organisation_id uuid NOT NULL,
  permission_code text NOT NULL CHECK (permission_code IN (
    'view_published_summary','view_published_results','view_final_report',
    'view_published_evidence','view_assigned_actions',
    'respond_assigned_actions','upload_assigned_action_evidence'
  )),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  PRIMARY KEY (grant_id,permission_code),
  CONSTRAINT inspect_access_grant_permissions_grant_fk
    FOREIGN KEY (grant_id,audit_id,inspect_organisation_id)
    REFERENCES public.inspect_access_grants(id,audit_id,inspect_organisation_id)
    ON DELETE RESTRICT
);

CREATE INDEX inspect_access_grant_permissions_audit_idx
  ON public.inspect_access_grant_permissions(audit_id,permission_code);

CREATE TABLE public.inspect_access_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  audit_id uuid NOT NULL,
  invitation_id uuid NULL,
  grant_id uuid NULL,
  event_type text NOT NULL CHECK (event_type IN (
    'invitation_created','invitation_resent','invitation_accepted',
    'invitation_revoked','grant_created','grant_reactivated',
    'permission_added','permission_removed','grant_revoked','grant_expired'
  )),
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  target_user_id uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  normalized_email text NULL,
  permission_code text NULL,
  reason text NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT inspect_access_events_audit_org_fk
    FOREIGN KEY (audit_id,inspect_organisation_id)
    REFERENCES public.inspect_audits(id,inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_access_events_invitation_fk
    FOREIGN KEY (invitation_id,audit_id,inspect_organisation_id)
    REFERENCES public.inspect_access_invitations(id,audit_id,inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_access_events_grant_fk
    FOREIGN KEY (grant_id,audit_id,inspect_organisation_id)
    REFERENCES public.inspect_access_grants(id,audit_id,inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_access_events_target_check
    CHECK (invitation_id IS NOT NULL OR grant_id IS NOT NULL)
);

CREATE INDEX inspect_access_events_audit_history_idx
  ON public.inspect_access_events(audit_id,created_at DESC);

ALTER TABLE public.inspect_access_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_access_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_access_grant_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_access_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE
  public.inspect_access_invitations,
  public.inspect_access_grants,
  public.inspect_access_grant_permissions,
  public.inspect_access_events
FROM PUBLIC,anon,authenticated;

-- Managers can inspect invitation metadata but never read token_hash.
GRANT SELECT (
  id,inspect_organisation_id,audit_id,normalized_email,requested_permissions,status,
  expires_at,created_at,created_by,accepted_at,accepted_by,consumed_at,
  revoked_at,revoked_by,revoked_reason
) ON public.inspect_access_invitations TO authenticated;
GRANT SELECT ON TABLE
  public.inspect_access_grants,
  public.inspect_access_grant_permissions,
  public.inspect_access_events
TO authenticated;

CREATE POLICY inspect_access_invitations_select_manager
  ON public.inspect_access_invitations FOR SELECT TO authenticated
  USING (private.inspect_is_audit_workspace_manager(audit_id));
CREATE POLICY inspect_access_grants_select_manager
  ON public.inspect_access_grants FOR SELECT TO authenticated
  USING (private.inspect_is_audit_workspace_manager(audit_id));
CREATE POLICY inspect_access_grant_permissions_select_manager
  ON public.inspect_access_grant_permissions FOR SELECT TO authenticated
  USING (private.inspect_is_audit_workspace_manager(audit_id));
CREATE POLICY inspect_access_events_select_manager
  ON public.inspect_access_events FOR SELECT TO authenticated
  USING (private.inspect_is_audit_workspace_manager(audit_id));

CREATE OR REPLACE FUNCTION private.inspect_guard_access_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'O histórico de convites e concessões é imutável'
    USING ERRCODE='check_violation';
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_guard_access_event() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER inspect_access_events_immutable
  BEFORE UPDATE OR DELETE ON public.inspect_access_events
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_access_event();

CREATE OR REPLACE FUNCTION private.inspect_valid_external_permissions(_permissions text[])
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $function$
  SELECT _permissions IS NOT NULL
    AND cardinality(_permissions) BETWEEN 1 AND 7
    AND _permissions <@ ARRAY[
      'view_published_summary','view_published_results','view_final_report',
      'view_published_evidence','view_assigned_actions',
      'respond_assigned_actions','upload_assigned_action_evidence'
    ]::text[]
    AND cardinality(_permissions) = (
      SELECT count(DISTINCT permission_code)::integer FROM unnest(_permissions) AS u(permission_code)
    );
$function$;
REVOKE ALL ON FUNCTION private.inspect_valid_external_permissions(text[]) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION private.inspect_is_audit_module_active(_audit_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.inspect_audits a
    JOIN public.inspect_organisations io ON io.id=a.inspect_organisation_id
    JOIN public.workspaces w ON w.id=io.workspace_id
    WHERE a.id=_audit_id
      AND io.status='active'
      AND (
        EXISTS (
          SELECT 1 FROM public.workspace_modules wm
          WHERE wm.workspace_id=w.id AND wm.module_slug='inspect' AND wm.is_active=true
        )
        OR (
          w.modulo='inspect'
          AND NOT EXISTS (
            SELECT 1 FROM public.workspace_modules wm
            WHERE wm.workspace_id=w.id AND wm.module_slug='inspect'
          )
        )
      )
  );
$function$;
REVOKE ALL ON FUNCTION private.inspect_is_audit_module_active(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.inspect_is_audit_module_active(uuid) TO authenticated;

-- Entitlement only. Callers must also verify that the requested resource is
-- part of a published submission/publication before returning external data.
CREATE OR REPLACE FUNCTION private.inspect_has_active_access_grant(
  _audit_id uuid,
  _permission text DEFAULT NULL
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.inspect_access_grants g
      JOIN public.inspect_audits a ON a.id=g.audit_id
      JOIN public.inspect_organisations io ON io.id=a.inspect_organisation_id
      JOIN public.inspect_establishments e
        ON e.id=a.establishment_id AND e.inspect_organisation_id=a.inspect_organisation_id
      WHERE g.audit_id=_audit_id
        AND g.user_id=(SELECT auth.uid())
        AND g.status='active'
        AND (g.expires_at IS NULL OR g.expires_at > now())
        AND a.status IN ('submitted','closed')
        AND io.status='active'
        AND e.status='active'
        AND private.inspect_is_audit_module_active(_audit_id)
        AND (
          _permission IS NULL
          OR EXISTS (
            SELECT 1 FROM public.inspect_access_grant_permissions gp
            WHERE gp.grant_id=g.id
              AND gp.permission_code=_permission
          )
        )
    );
$function$;
REVOKE ALL ON FUNCTION private.inspect_has_active_access_grant(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.inspect_has_active_access_grant(uuid,text) TO authenticated;

CREATE OR REPLACE FUNCTION private.inspect_create_access_invitation(
  _audit_id uuid,
  _email text,
  _expires_at timestamptz,
  _permissions text[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _org_id uuid;
  _audit_status text;
  _normalized_email text := lower(btrim(coalesce(_email,'')));
  _invitation_id uuid;
  _token text;
  _token_hash text;
  _resent boolean := false;
  _old record;
BEGIN
  IF _actor IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501'; END IF;
  IF _normalized_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
    OR _expires_at IS NULL OR _expires_at <= now()
    OR _expires_at > now()+interval '7 days'
    OR NOT private.inspect_valid_external_permissions(_permissions) THEN
    RAISE EXCEPTION 'Email, token, validade ou permissões do convite inválidos'
      USING ERRCODE='22023';
  END IF;

  _token:=encode(extensions.gen_random_bytes(32),'hex');
  _token_hash:=encode(extensions.digest(convert_to(_token,'UTF8'),'sha256'),'hex');

  SELECT a.inspect_organisation_id,a.status INTO _org_id,_audit_status
  FROM public.inspect_audits a WHERE a.id=_audit_id FOR UPDATE;
  IF _org_id IS NULL OR NOT private.inspect_can_manage_audit_templates(_org_id) THEN
    RAISE EXCEPTION 'Sem permissão para convidar utilizadores para esta auditoria'
      USING ERRCODE='42501';
  END IF;
  IF _audit_status NOT IN ('in_progress','submitted','closed') THEN
    RAISE EXCEPTION 'Só é possível convidar durante execução ou após submissão'
      USING ERRCODE='check_violation';
  END IF;

  FOR _old IN
    UPDATE public.inspect_access_invitations
    SET status='revoked',revoked_at=clock_timestamp(),revoked_by=_actor,
        revoked_reason='Reenvio: token anterior invalidado'
    WHERE audit_id=_audit_id AND normalized_email=_normalized_email AND status='pending'
    RETURNING id
  LOOP
    _resent:=true;
    INSERT INTO public.inspect_access_events(
      inspect_organisation_id,audit_id,invitation_id,event_type,actor_id,
      normalized_email,reason
    ) VALUES (
      _org_id,_audit_id,_old.id,'invitation_revoked',_actor,_normalized_email,
      'Reenvio: token anterior invalidado'
    );
  END LOOP;

  INSERT INTO public.inspect_access_invitations(
    inspect_organisation_id,audit_id,normalized_email,token_hash,
    requested_permissions,status,expires_at,created_by
  ) VALUES (
    _org_id,_audit_id,_normalized_email,_token_hash,_permissions,'pending',_expires_at,_actor
  ) RETURNING id INTO _invitation_id;

  INSERT INTO public.inspect_access_events(
    inspect_organisation_id,audit_id,invitation_id,event_type,actor_id,normalized_email
  ) VALUES (
    _org_id,_audit_id,_invitation_id,
    CASE WHEN _resent THEN 'invitation_resent' ELSE 'invitation_created' END,
    _actor,_normalized_email
  );

  RETURN pg_catalog.jsonb_build_object('invitation_id',_invitation_id,'token',_token);
END;
$function$;

CREATE OR REPLACE FUNCTION private.inspect_accept_access_invitation(_token text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _account_email text;
  _token_hash text;
  _invitation public.inspect_access_invitations%ROWTYPE;
  _audit_status text;
  _org_status text;
  _grant public.inspect_access_grants%ROWTYPE;
  _grant_id uuid;
  _permission text;
  _grant_event text := 'grant_created';
BEGIN
  IF _actor IS NULL OR _token IS NULL OR length(_token) NOT BETWEEN 32 AND 512 THEN
    RAISE EXCEPTION 'Sessão ou token inválido' USING ERRCODE='42501';
  END IF;

  SELECT lower(btrim(u.email)) INTO _account_email
  FROM auth.users u
  WHERE u.id=_actor AND u.email_confirmed_at IS NOT NULL;
  IF _account_email IS NULL THEN
    RAISE EXCEPTION 'A conta tem de ter email confirmado' USING ERRCODE='42501';
  END IF;

  _token_hash:=encode(
    extensions.digest(convert_to(_token,'UTF8'),'sha256'),'hex'
  );
  SELECT * INTO _invitation
  FROM public.inspect_access_invitations i
  WHERE i.token_hash=_token_hash
  FOR UPDATE;

  IF NOT FOUND OR _invitation.status<>'pending' OR _invitation.expires_at<=now() THEN
    RAISE EXCEPTION 'Convite inexistente, consumido, revogado ou expirado'
      USING ERRCODE='42501';
  END IF;
  IF _account_email IS DISTINCT FROM _invitation.normalized_email THEN
    RAISE EXCEPTION 'O email confirmado da conta não corresponde ao destinatário'
      USING ERRCODE='42501';
  END IF;

  SELECT a.status,io.status INTO _audit_status,_org_status
  FROM public.inspect_audits a
  JOIN public.inspect_organisations io ON io.id=a.inspect_organisation_id
  WHERE a.id=_invitation.audit_id;
  IF _audit_status NOT IN ('in_progress','submitted','closed')
    OR _org_status<>'active'
    OR NOT private.inspect_is_audit_module_active(_invitation.audit_id) THEN
    RAISE EXCEPTION 'A auditoria, organização ou módulo já não aceita convites'
      USING ERRCODE='check_violation';
  END IF;

  SELECT * INTO _grant
  FROM public.inspect_access_grants g
  WHERE g.audit_id=_invitation.audit_id AND g.user_id=_actor
  FOR UPDATE;

  IF FOUND THEN
    IF _grant.status='active' AND (_grant.expires_at IS NULL OR _grant.expires_at>now()) THEN
      RAISE EXCEPTION 'Já existe uma concessão activa para esta auditoria'
        USING ERRCODE='23505';
    END IF;
    UPDATE public.inspect_access_grants
    SET invitation_id=_invitation.id,status='active',
        accepted_at=clock_timestamp(),accepted_by=_actor,
        expires_at=NULL,revoked_at=NULL,revoked_by=NULL,revoked_reason=NULL,
        updated_at=clock_timestamp(),updated_by=_actor
    WHERE id=_grant.id
    RETURNING id INTO _grant_id;
    _grant_event:='grant_reactivated';
  ELSE
    INSERT INTO public.inspect_access_grants(
      inspect_organisation_id,audit_id,invitation_id,user_id,status,
      created_by,accepted_at,accepted_by,updated_by
    ) VALUES (
      _invitation.inspect_organisation_id,_invitation.audit_id,_invitation.id,_actor,'active',
      _invitation.created_by,clock_timestamp(),_actor,_actor
    ) RETURNING id INTO _grant_id;
  END IF;

  UPDATE public.inspect_access_invitations
  SET status='accepted',accepted_at=clock_timestamp(),accepted_by=_actor,
      consumed_at=clock_timestamp()
  WHERE id=_invitation.id;

  FOR _permission IN
    SELECT gp.permission_code
    FROM public.inspect_access_grant_permissions gp
    WHERE gp.grant_id=_grant_id
      AND NOT (gp.permission_code=ANY(_invitation.requested_permissions))
  LOOP
    DELETE FROM public.inspect_access_grant_permissions
    WHERE grant_id=_grant_id AND permission_code=_permission;
    INSERT INTO public.inspect_access_events(
      inspect_organisation_id,audit_id,invitation_id,grant_id,event_type,
      actor_id,target_user_id,normalized_email,permission_code,reason
    ) VALUES (
      _invitation.inspect_organisation_id,_invitation.audit_id,_invitation.id,_grant_id,
      'permission_removed',_actor,_actor,_account_email,_permission,
      'Permissões substituídas por nova aceitação'
    );
  END LOOP;

  FOREACH _permission IN ARRAY _invitation.requested_permissions LOOP
    IF NOT EXISTS (
      SELECT 1 FROM public.inspect_access_grant_permissions gp
      WHERE gp.grant_id=_grant_id AND gp.permission_code=_permission
    ) THEN
      INSERT INTO public.inspect_access_grant_permissions(
        grant_id,audit_id,inspect_organisation_id,permission_code,created_by
      ) VALUES (
        _grant_id,_invitation.audit_id,_invitation.inspect_organisation_id,_permission,_actor
      );
      INSERT INTO public.inspect_access_events(
        inspect_organisation_id,audit_id,invitation_id,grant_id,event_type,
        actor_id,target_user_id,normalized_email,permission_code
      ) VALUES (
        _invitation.inspect_organisation_id,_invitation.audit_id,_invitation.id,_grant_id,
        'permission_added',_actor,_actor,_account_email,_permission
      );
    END IF;
  END LOOP;

  INSERT INTO public.inspect_access_events(
    inspect_organisation_id,audit_id,invitation_id,grant_id,event_type,
    actor_id,target_user_id,normalized_email
  ) VALUES (
    _invitation.inspect_organisation_id,_invitation.audit_id,_invitation.id,_grant_id,
    'invitation_accepted',_actor,_actor,_account_email
  );

  INSERT INTO public.inspect_access_events(
    inspect_organisation_id,audit_id,grant_id,event_type,actor_id,target_user_id
  ) VALUES (
    _invitation.inspect_organisation_id,_invitation.audit_id,_grant_id,
    _grant_event,_actor,_actor
  );

  RETURN _grant_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.inspect_revoke_access_invitation(
  _invitation_id uuid,
  _reason text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _invitation public.inspect_access_invitations%ROWTYPE;
BEGIN
  IF _actor IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501'; END IF;
  IF length(btrim(coalesce(_reason,''))) NOT BETWEEN 3 AND 1000 THEN
    RAISE EXCEPTION 'Indique o motivo da revogação do convite' USING ERRCODE='22023';
  END IF;

  SELECT * INTO _invitation
  FROM public.inspect_access_invitations i
  WHERE i.id=_invitation_id
  FOR UPDATE;

  IF NOT FOUND OR NOT private.inspect_is_audit_workspace_manager(_invitation.audit_id) THEN
    RAISE EXCEPTION 'Sem permissão para revogar este convite' USING ERRCODE='42501';
  END IF;
  IF _invitation.status<>'pending' THEN
    RAISE EXCEPTION 'O convite já não está pendente' USING ERRCODE='check_violation';
  END IF;

  UPDATE public.inspect_access_invitations
  SET status='revoked',revoked_at=clock_timestamp(),revoked_by=_actor,
      revoked_reason=btrim(_reason)
  WHERE id=_invitation_id;

  INSERT INTO public.inspect_access_events(
    inspect_organisation_id,audit_id,invitation_id,event_type,actor_id,
    normalized_email,reason
  ) VALUES (
    _invitation.inspect_organisation_id,_invitation.audit_id,_invitation.id,
    'invitation_revoked',_actor,_invitation.normalized_email,btrim(_reason)
  );

  RETURN _invitation_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.inspect_revoke_access_grant(_grant_id uuid,_reason text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _grant public.inspect_access_grants%ROWTYPE;
BEGIN
  IF _actor IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501'; END IF;
  IF length(btrim(coalesce(_reason,''))) NOT BETWEEN 3 AND 1000 THEN
    RAISE EXCEPTION 'Indique o motivo da revogação' USING ERRCODE='22023';
  END IF;
  SELECT * INTO _grant FROM public.inspect_access_grants g
  WHERE g.id=_grant_id FOR UPDATE;
  IF NOT FOUND OR NOT private.inspect_is_audit_workspace_manager(_grant.audit_id) THEN
    RAISE EXCEPTION 'Sem permissão para revogar esta concessão' USING ERRCODE='42501';
  END IF;
  IF _grant.status<>'active' THEN
    RAISE EXCEPTION 'A concessão já não está activa' USING ERRCODE='check_violation';
  END IF;

  UPDATE public.inspect_access_grants
  SET status='revoked',revoked_at=clock_timestamp(),revoked_by=_actor,
      revoked_reason=btrim(_reason),updated_at=clock_timestamp(),updated_by=_actor
  WHERE id=_grant_id;

  INSERT INTO public.inspect_access_events(
    inspect_organisation_id,audit_id,grant_id,event_type,actor_id,target_user_id,reason
  ) VALUES (
    _grant.inspect_organisation_id,_grant.audit_id,_grant.id,
    'grant_revoked',_actor,_grant.user_id,btrim(_reason)
  );
  RETURN _grant_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.inspect_update_access_grant_permissions(
  _grant_id uuid,
  _permissions text[],
  _reason text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _grant public.inspect_access_grants%ROWTYPE;
  _permission text;
BEGIN
  IF _actor IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501'; END IF;
  IF NOT private.inspect_valid_external_permissions(_permissions) THEN
    RAISE EXCEPTION 'Conjunto de permissões inválido' USING ERRCODE='22023';
  END IF;
  IF length(btrim(coalesce(_reason,''))) NOT BETWEEN 3 AND 1000 THEN
    RAISE EXCEPTION 'Indique o motivo da alteração de permissões' USING ERRCODE='22023';
  END IF;

  SELECT * INTO _grant FROM public.inspect_access_grants g
  WHERE g.id=_grant_id FOR UPDATE;
  IF NOT FOUND
    OR NOT private.inspect_can_manage_audit_templates(_grant.inspect_organisation_id) THEN
    RAISE EXCEPTION 'Sem permissão para alterar permissões desta concessão' USING ERRCODE='42501';
  END IF;
  IF _grant.status<>'active' THEN
    RAISE EXCEPTION 'A concessão não está activa' USING ERRCODE='check_violation';
  END IF;

  FOR _permission IN
    SELECT gp.permission_code FROM public.inspect_access_grant_permissions gp
    WHERE gp.grant_id=_grant_id AND NOT (gp.permission_code=ANY(_permissions))
  LOOP
    DELETE FROM public.inspect_access_grant_permissions
    WHERE grant_id=_grant_id AND permission_code=_permission;
    INSERT INTO public.inspect_access_events(
      inspect_organisation_id,audit_id,grant_id,event_type,actor_id,
      target_user_id,permission_code,reason
    ) VALUES (
      _grant.inspect_organisation_id,_grant.audit_id,_grant.id,
      'permission_removed',_actor,_grant.user_id,_permission,btrim(_reason)
    );
  END LOOP;

  FOREACH _permission IN ARRAY _permissions LOOP
    IF NOT EXISTS (
      SELECT 1 FROM public.inspect_access_grant_permissions gp
      WHERE gp.grant_id=_grant_id AND gp.permission_code=_permission
    ) THEN
      INSERT INTO public.inspect_access_grant_permissions(
        grant_id,audit_id,inspect_organisation_id,permission_code,created_by
      ) VALUES (
        _grant.id,_grant.audit_id,_grant.inspect_organisation_id,_permission,_actor
      );
      INSERT INTO public.inspect_access_events(
        inspect_organisation_id,audit_id,grant_id,event_type,actor_id,
        target_user_id,permission_code,reason
      ) VALUES (
        _grant.inspect_organisation_id,_grant.audit_id,_grant.id,
        'permission_added',_actor,_grant.user_id,_permission,btrim(_reason)
      );
    END IF;
  END LOOP;

  RETURN _grant_id;
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_create_access_invitation(uuid,text,timestamptz,text[])
  FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.inspect_accept_access_invitation(text)
  FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.inspect_revoke_access_invitation(uuid,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.inspect_revoke_access_grant(uuid,text)
  FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.inspect_update_access_grant_permissions(uuid,text[],text)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.inspect_create_access_invitation(uuid,text,timestamptz,text[])
  TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_accept_access_invitation(text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_revoke_access_invitation(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_revoke_access_grant(uuid,text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_update_access_grant_permissions(uuid,text[],text)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.inspect_create_access_invitation(
  _audit_id uuid,_email text,_expires_at timestamptz,_permissions text[]
)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path=''
AS $function$ SELECT private.inspect_create_access_invitation(_audit_id,_email,_expires_at,_permissions); $function$;

CREATE OR REPLACE FUNCTION public.inspect_accept_access_invitation(_token text)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path=''
AS $function$ SELECT private.inspect_accept_access_invitation(_token); $function$;

CREATE OR REPLACE FUNCTION public.inspect_revoke_access_invitation(
  _invitation_id uuid,_reason text
)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path=''
AS $function$ SELECT private.inspect_revoke_access_invitation(_invitation_id,_reason); $function$;

CREATE OR REPLACE FUNCTION public.inspect_revoke_access_grant(_grant_id uuid,_reason text)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path=''
AS $function$ SELECT private.inspect_revoke_access_grant(_grant_id,_reason); $function$;

CREATE OR REPLACE FUNCTION public.inspect_update_access_grant_permissions(
  _grant_id uuid,_permissions text[],_reason text DEFAULT NULL
)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path=''
AS $function$ SELECT private.inspect_update_access_grant_permissions(_grant_id,_permissions,_reason); $function$;

CREATE OR REPLACE FUNCTION public.inspect_has_active_access_grant(
  _audit_id uuid,_permission text DEFAULT NULL
)
RETURNS boolean LANGUAGE sql SECURITY INVOKER STABLE SET search_path=''
AS $function$ SELECT private.inspect_has_active_access_grant(_audit_id,_permission); $function$;

REVOKE ALL ON FUNCTION public.inspect_create_access_invitation(uuid,text,timestamptz,text[])
  FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.inspect_accept_access_invitation(text)
  FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.inspect_revoke_access_invitation(uuid,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.inspect_revoke_access_grant(uuid,text)
  FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.inspect_update_access_grant_permissions(uuid,text[],text)
  FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.inspect_has_active_access_grant(uuid,text)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_create_access_invitation(uuid,text,timestamptz,text[])
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.inspect_accept_access_invitation(text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.inspect_revoke_access_invitation(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.inspect_revoke_access_grant(uuid,text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.inspect_update_access_grant_permissions(uuid,text[],text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.inspect_has_active_access_grant(uuid,text)
  TO authenticated;

COMMENT ON TABLE public.inspect_access_invitations IS
  'Convites de uso único, endereçados por email e armazenados apenas com hash de token; sem user_id do browser.';
COMMENT ON TABLE public.inspect_access_grants IS
  'Concessão por auditoria concreta; não concede membership no workspace nem acesso antes da submissão.';
COMMENT ON FUNCTION private.inspect_has_active_access_grant(uuid,text) IS
  'Verifica concessão activa e permissão; o chamador ainda tem de limitar a resposta a recursos efectivamente publicados.';

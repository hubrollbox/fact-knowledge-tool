-- FKT Inspect: explicit internal audit assignments and append-only history.
-- Owner/admin manage assignments; editor executes only assigned audits; viewer is observer/read-only.
-- External users remain outside workspace_members and use the separate grant model.

CREATE TABLE public.inspect_audit_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL
    REFERENCES public.inspect_organisations(id) ON DELETE RESTRICT,
  audit_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  assignment_role text NOT NULL CHECK (assignment_role IN ('auditor','reviewer','observer')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','revoked')),
  valid_from timestamptz NOT NULL DEFAULT clock_timestamp(),
  valid_until timestamptz NULL,
  assigned_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  revoked_at timestamptz NULL,
  revoked_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  revoke_reason text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,

  CONSTRAINT inspect_audit_assignments_audit_org_fk
    FOREIGN KEY (audit_id,inspect_organisation_id)
    REFERENCES public.inspect_audits(id,inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_audit_assignments_id_audit_org_unique
    UNIQUE (id,audit_id,inspect_organisation_id),
  CONSTRAINT inspect_audit_assignments_audit_user_unique
    UNIQUE (audit_id,user_id),
  CONSTRAINT inspect_audit_assignments_valid_period_check
    CHECK (valid_until IS NULL OR valid_until > valid_from),
  CONSTRAINT inspect_audit_assignments_revocation_check
    CHECK (
      (status='active' AND revoked_at IS NULL AND revoked_by IS NULL AND revoke_reason IS NULL)
      OR
      (status='revoked' AND revoked_at IS NOT NULL AND revoked_by IS NOT NULL
        AND length(btrim(coalesce(revoke_reason,''))) BETWEEN 3 AND 1000)
    )
);

CREATE INDEX inspect_audit_assignments_user_active_idx
  ON public.inspect_audit_assignments(user_id,audit_id,valid_from,valid_until)
  WHERE status='active';
CREATE INDEX inspect_audit_assignments_audit_status_idx
  ON public.inspect_audit_assignments(audit_id,status,assignment_role);

CREATE TABLE public.inspect_audit_assignment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  audit_id uuid NOT NULL,
  assignment_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  event_type text NOT NULL CHECK (event_type IN ('created','role_changed','reactivated','updated','revoked')),
  from_role text NULL,
  to_role text NOT NULL,
  from_status text NULL,
  to_status text NOT NULL,
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  reason text NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT inspect_audit_assignment_events_audit_org_fk
    FOREIGN KEY (audit_id,inspect_organisation_id)
    REFERENCES public.inspect_audits(id,inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_audit_assignment_events_assignment_fk
    FOREIGN KEY (assignment_id,audit_id,inspect_organisation_id)
    REFERENCES public.inspect_audit_assignments(id,audit_id,inspect_organisation_id)
    ON DELETE RESTRICT
);

CREATE INDEX inspect_audit_assignment_events_history_idx
  ON public.inspect_audit_assignment_events(assignment_id,created_at DESC);

ALTER TABLE public.inspect_audit_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_audit_assignment_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE
  public.inspect_audit_assignments,
  public.inspect_audit_assignment_events
FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE
  public.inspect_audit_assignments,
  public.inspect_audit_assignment_events
TO authenticated;

CREATE OR REPLACE FUNCTION private.inspect_is_audit_workspace_member(_audit_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.inspect_audits a
      JOIN public.inspect_organisations io ON io.id=a.inspect_organisation_id
      WHERE a.id=_audit_id
        AND private.workspace_role_for_current_user(io.workspace_id) IS NOT NULL
    );
$function$;

CREATE OR REPLACE FUNCTION private.inspect_is_audit_workspace_manager(_audit_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.inspect_audits a
      JOIN public.inspect_organisations io ON io.id=a.inspect_organisation_id
      WHERE a.id=_audit_id
        AND private.workspace_role_for_current_user(io.workspace_id) IN ('owner','admin')
    );
$function$;

CREATE OR REPLACE FUNCTION private.inspect_has_active_audit_assignment(
  _audit_id uuid,
  _roles text[] DEFAULT NULL
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND private.inspect_is_audit_workspace_member(_audit_id)
    AND EXISTS (
      SELECT 1
      FROM public.inspect_audit_assignments aa
      JOIN public.inspect_audits a ON a.id=aa.audit_id
      JOIN public.inspect_organisations io ON io.id=a.inspect_organisation_id
      JOIN public.inspect_establishments e
        ON e.id=a.establishment_id AND e.inspect_organisation_id=a.inspect_organisation_id
      WHERE aa.audit_id=_audit_id
        AND aa.user_id=(SELECT auth.uid())
        AND aa.status='active'
        AND aa.valid_from <= now()
        AND (aa.valid_until IS NULL OR aa.valid_until > now())
        AND io.status='active'
        AND e.status='active'
        AND (
          aa.assignment_role='observer'
          OR private.workspace_role_for_current_user(io.workspace_id) IN ('owner','admin','editor')
        )
        AND (_roles IS NULL OR aa.assignment_role=ANY(_roles))
    );
$function$;

CREATE OR REPLACE FUNCTION private.inspect_can_read_audit(_audit_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.inspect_is_audit_workspace_manager(_audit_id)
    OR private.inspect_has_active_audit_assignment(_audit_id,ARRAY['auditor','reviewer','observer']);
$function$;

REVOKE ALL ON FUNCTION private.inspect_is_audit_workspace_member(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.inspect_is_audit_workspace_manager(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.inspect_has_active_audit_assignment(uuid,text[]) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.inspect_can_read_audit(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.inspect_is_audit_workspace_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_is_audit_workspace_manager(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_has_active_audit_assignment(uuid,text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_can_read_audit(uuid) TO authenticated;

DROP POLICY IF EXISTS inspect_audits_select_management_metadata ON public.inspect_audits;
CREATE POLICY inspect_audits_select_authorized
  ON public.inspect_audits FOR SELECT TO authenticated
  USING (private.inspect_can_read_audit(id));

CREATE POLICY inspect_audit_assignments_select
  ON public.inspect_audit_assignments FOR SELECT TO authenticated
  USING (
    private.inspect_is_audit_workspace_manager(audit_id)
    OR (
      user_id=(SELECT auth.uid())
      AND private.inspect_is_audit_workspace_member(audit_id)
    )
  );
CREATE POLICY inspect_audit_assignment_events_select
  ON public.inspect_audit_assignment_events FOR SELECT TO authenticated
  USING (
    private.inspect_is_audit_workspace_manager(audit_id)
    OR (
      user_id=(SELECT auth.uid())
      AND private.inspect_is_audit_workspace_member(audit_id)
    )
  );

CREATE OR REPLACE FUNCTION private.inspect_guard_audit_assignment_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'O histórico de atribuições é imutável'
    USING ERRCODE = 'check_violation';
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_guard_audit_assignment_event()
  FROM PUBLIC,anon,authenticated;
CREATE TRIGGER inspect_audit_assignment_events_immutable
  BEFORE UPDATE OR DELETE ON public.inspect_audit_assignment_events
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_audit_assignment_event();

CREATE OR REPLACE FUNCTION private.inspect_assign_audit_role(
  _audit_id uuid,
  _user_id uuid,
  _assignment_role text,
  _valid_from timestamptz DEFAULT clock_timestamp(),
  _valid_until timestamptz DEFAULT NULL,
  _reason text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _organisation_id uuid;
  _workspace_id uuid;
  _audit_status text;
  _target_core_role text;
  _assignment public.inspect_audit_assignments%ROWTYPE;
  _assignment_id uuid;
  _event_type text;
  _from_role text;
  _from_status text;
BEGIN
  IF _actor IS NULL OR _user_id IS NULL THEN
    RAISE EXCEPTION 'Sessão e utilizador-alvo obrigatórios' USING ERRCODE = '42501';
  END IF;
  IF _assignment_role IS NULL OR _assignment_role NOT IN ('auditor','reviewer','observer') THEN
    RAISE EXCEPTION 'Função de auditoria inválida' USING ERRCODE = '22023';
  END IF;
  IF _valid_from IS NULL OR (_valid_until IS NOT NULL AND (_valid_until <= _valid_from OR _valid_until <= now())) THEN
    RAISE EXCEPTION 'Período de atribuição inválido' USING ERRCODE = '22023';
  END IF;

  SELECT a.inspect_organisation_id,a.status,io.workspace_id
    INTO _organisation_id,_audit_status,_workspace_id
  FROM public.inspect_audits a
  JOIN public.inspect_organisations io ON io.id=a.inspect_organisation_id
  WHERE a.id=_audit_id
  FOR UPDATE OF a;

  IF _organisation_id IS NULL
    OR NOT private.inspect_can_manage_audit_templates(_organisation_id) THEN
    RAISE EXCEPTION 'Sem permissão para gerir atribuições desta auditoria'
      USING ERRCODE = '42501';
  END IF;
  IF _audit_status='cancelled' THEN
    RAISE EXCEPTION 'Não é possível atribuir utilizadores a uma auditoria cancelada'
      USING ERRCODE = 'check_violation';
  END IF;

  SELECT CASE WHEN w.user_id=_user_id THEN 'owner' ELSE wm.role END
    INTO _target_core_role
  FROM public.workspaces w
  LEFT JOIN public.workspace_members wm
    ON wm.workspace_id=w.id AND wm.user_id=_user_id
  WHERE w.id=_workspace_id
    AND (w.user_id=_user_id OR wm.user_id=_user_id);

  IF _target_core_role IS NULL THEN
    RAISE EXCEPTION 'O destinatário tem de ser membro do workspace da organização'
      USING ERRCODE = '42501';
  END IF;
  IF _assignment_role IN ('auditor','reviewer')
    AND _target_core_role NOT IN ('owner','admin','editor') THEN
    RAISE EXCEPTION 'O papel Core viewer só pode receber atribuição observer'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO _assignment
  FROM public.inspect_audit_assignments aa
  WHERE aa.audit_id=_audit_id AND aa.user_id=_user_id
  FOR UPDATE;

  IF FOUND THEN
    _assignment_id := _assignment.id;
    _from_role := _assignment.assignment_role;
    _from_status := _assignment.status;
    IF (_from_role IS DISTINCT FROM _assignment_role
        OR _from_status IS DISTINCT FROM 'active'
        OR _assignment.valid_from IS DISTINCT FROM _valid_from
        OR _assignment.valid_until IS DISTINCT FROM _valid_until)
      AND length(btrim(coalesce(_reason,''))) NOT BETWEEN 3 AND 1000 THEN
      RAISE EXCEPTION 'Indique o motivo da alteração/reactivação da atribuição'
        USING ERRCODE = '22023';
    END IF;

    UPDATE public.inspect_audit_assignments
    SET assignment_role=_assignment_role,
        status='active',
        valid_from=_valid_from,
        valid_until=_valid_until,
        assigned_by=_actor,
        revoked_at=NULL,
        revoked_by=NULL,
        revoke_reason=NULL,
        updated_at=clock_timestamp(),
        updated_by=_actor
    WHERE id=_assignment_id;

    _event_type := CASE
      WHEN _from_status='revoked' THEN 'reactivated'
      WHEN _from_role IS DISTINCT FROM _assignment_role THEN 'role_changed'
      ELSE 'updated'
    END;
  ELSE
    INSERT INTO public.inspect_audit_assignments(
      inspect_organisation_id,audit_id,user_id,assignment_role,status,
      valid_from,valid_until,assigned_by,created_by,updated_by
    ) VALUES (
      _organisation_id,_audit_id,_user_id,_assignment_role,'active',
      _valid_from,_valid_until,_actor,_actor,_actor
    ) RETURNING id INTO _assignment_id;
    _event_type := 'created';
    _from_role := NULL;
    _from_status := NULL;
  END IF;

  INSERT INTO public.inspect_audit_assignment_events(
    inspect_organisation_id,audit_id,assignment_id,user_id,event_type,
    from_role,to_role,from_status,to_status,actor_id,reason
  ) VALUES (
    _organisation_id,_audit_id,_assignment_id,_user_id,_event_type,
    _from_role,_assignment_role,_from_status,'active',_actor,nullif(btrim(coalesce(_reason,'')),'')
  );

  RETURN _assignment_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.inspect_revoke_audit_assignment(
  _assignment_id uuid,
  _reason text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _assignment public.inspect_audit_assignments%ROWTYPE;
BEGIN
  IF _actor IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE = '42501'; END IF;
  IF length(btrim(coalesce(_reason,''))) NOT BETWEEN 3 AND 1000 THEN
    RAISE EXCEPTION 'Indique o motivo da revogação' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO _assignment
  FROM public.inspect_audit_assignments aa
  WHERE aa.id=_assignment_id
  FOR UPDATE;

  IF NOT FOUND
    OR NOT private.inspect_is_audit_workspace_manager(_assignment.audit_id) THEN
    RAISE EXCEPTION 'Sem permissão para revogar esta atribuição' USING ERRCODE = '42501';
  END IF;
  IF _assignment.status <> 'active' THEN
    RAISE EXCEPTION 'A atribuição já não está activa' USING ERRCODE = 'check_violation';
  END IF;

  UPDATE public.inspect_audit_assignments
  SET status='revoked',
      revoked_at=clock_timestamp(),
      revoked_by=_actor,
      revoke_reason=btrim(_reason),
      updated_at=clock_timestamp(),
      updated_by=_actor
  WHERE id=_assignment_id;

  INSERT INTO public.inspect_audit_assignment_events(
    inspect_organisation_id,audit_id,assignment_id,user_id,event_type,
    from_role,to_role,from_status,to_status,actor_id,reason
  ) VALUES (
    _assignment.inspect_organisation_id,_assignment.audit_id,_assignment.id,_assignment.user_id,
    'revoked',_assignment.assignment_role,_assignment.assignment_role,
    'active','revoked',_actor,btrim(_reason)
  );

  RETURN _assignment_id;
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_assign_audit_role(uuid,uuid,text,timestamptz,timestamptz,text)
  FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.inspect_revoke_audit_assignment(uuid,text)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.inspect_assign_audit_role(uuid,uuid,text,timestamptz,timestamptz,text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION private.inspect_revoke_audit_assignment(uuid,text)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.inspect_assign_audit_role(
  _audit_id uuid,
  _user_id uuid,
  _assignment_role text,
  _valid_from timestamptz DEFAULT clock_timestamp(),
  _valid_until timestamptz DEFAULT NULL,
  _reason text DEFAULT NULL
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.inspect_assign_audit_role(
    _audit_id,_user_id,_assignment_role,_valid_from,_valid_until,_reason
  );
$function$;

CREATE OR REPLACE FUNCTION public.inspect_revoke_audit_assignment(
  _assignment_id uuid,
  _reason text
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.inspect_revoke_audit_assignment(_assignment_id,_reason);
$function$;

REVOKE ALL ON FUNCTION public.inspect_assign_audit_role(uuid,uuid,text,timestamptz,timestamptz,text)
  FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.inspect_revoke_audit_assignment(uuid,text)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_assign_audit_role(uuid,uuid,text,timestamptz,timestamptz,text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.inspect_revoke_audit_assignment(uuid,text)
  TO authenticated;

COMMENT ON TABLE public.inspect_audit_assignments IS
  'Atribuição actual por auditoria/utilizador; histórico imutável em inspect_audit_assignment_events.';
COMMENT ON TABLE public.inspect_audit_assignment_events IS
  'Eventos append-only de criação, alteração, reactivação e revogação de atribuições internas.';

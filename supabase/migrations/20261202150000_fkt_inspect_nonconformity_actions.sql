-- FKT Inspect: corrective actions and independent effectiveness verification.
-- Repository/CI only. Do not apply to the remote Supabase project without explicit approval.

ALTER TABLE public.inspect_nonconformity_events
  DROP CONSTRAINT inspect_nonconformity_events_event_type_check;
ALTER TABLE public.inspect_nonconformity_events
  ADD CONSTRAINT inspect_nonconformity_events_event_type_check
  CHECK (event_type IN (
    'created','updated','status_changed','reopened','cancelled','source_linked',
    'action_created','action_updated','action_completed',
    'effectiveness_verified','effectiveness_failed'
  ));

CREATE OR REPLACE FUNCTION private.inspect_is_active_establishment_member(
  _organisation_id uuid,
  _establishment_id uuid,
  _user_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT _user_id IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.inspect_establishment_memberships m
    JOIN public.inspect_organisations io ON io.id=m.inspect_organisation_id
    JOIN public.workspaces w ON w.id=io.workspace_id
    WHERE m.inspect_organisation_id=_organisation_id
      AND m.establishment_id=_establishment_id
      AND m.user_id=_user_id
      AND m.role IN ('manager','haccp_responsible','staff')
      AND m.valid_from<=clock_timestamp()
      AND (m.valid_until IS NULL OR m.valid_until>clock_timestamp())
      AND (
        w.user_id=_user_id
        OR EXISTS (
          SELECT 1 FROM public.workspace_members wm
          WHERE wm.workspace_id=w.id AND wm.user_id=_user_id
        )
      )
  );
$function$;
REVOKE ALL ON FUNCTION private.inspect_is_active_establishment_member(uuid,uuid,uuid)
  FROM PUBLIC, anon, authenticated;

CREATE TABLE public.inspect_nonconformity_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  nonconformity_id uuid NOT NULL,
  action_type text NOT NULL CHECK (action_type IN (
    'containment','cause_analysis','corrective','preventive'
  )),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 3 AND 240),
  description text NOT NULL CHECK (length(btrim(description)) BETWEEN 3 AND 5000),
  responsible_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  assigned_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  assigned_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  due_at timestamptz NULL,
  status text NOT NULL DEFAULT 'planned'
    CHECK (status IN ('planned','in_progress','completed','cancelled')),
  completion_note text NULL,
  completed_at timestamptz NULL,
  completed_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  created_by uuid NOT NULL DEFAULT (SELECT auth.uid()) REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,

  CONSTRAINT inspect_nonconformity_actions_nc_scope_fk
    FOREIGN KEY (nonconformity_id,inspect_organisation_id,establishment_id)
    REFERENCES public.inspect_nonconformities(id,inspect_organisation_id,establishment_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_nonconformity_actions_id_scope_unique
    UNIQUE (id,nonconformity_id,inspect_organisation_id,establishment_id),
  CONSTRAINT inspect_nonconformity_actions_completion_check
    CHECK (
      (status='completed'
        AND completed_at IS NOT NULL AND completed_by IS NOT NULL
        AND length(btrim(coalesce(completion_note,''))) BETWEEN 3 AND 3000)
      OR
      (status<>'completed'
        AND completed_at IS NULL AND completed_by IS NULL
        AND completion_note IS NULL)
    )
);

CREATE INDEX inspect_nonconformity_actions_scope_status_idx
  ON public.inspect_nonconformity_actions(
    inspect_organisation_id,establishment_id,nonconformity_id,status,due_at
  );
CREATE INDEX inspect_nonconformity_actions_responsible_idx
  ON public.inspect_nonconformity_actions(responsible_user_id,status,due_at);

CREATE OR REPLACE FUNCTION private.inspect_guard_nonconformity_action()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _nc_status text;
  _actor uuid := (SELECT auth.uid());
BEGIN
  IF _actor IS NULL THEN
    RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501';
  END IF;

  IF TG_OP='INSERT' THEN
    IF NOT private.inspect_has_active_establishment_role(
      NEW.inspect_organisation_id,NEW.establishment_id,
      ARRAY['manager','haccp_responsible']::text[]
    ) THEN
      RAISE EXCEPTION 'Só manager/responsável HACCP pode atribuir acções'
        USING ERRCODE='42501';
    END IF;
    IF NOT private.inspect_is_active_establishment_member(
      NEW.inspect_organisation_id,NEW.establishment_id,NEW.responsible_user_id
    ) THEN
      RAISE EXCEPTION 'O responsável não tem membership activa neste estabelecimento'
        USING ERRCODE='42501';
    END IF;
    SELECT status INTO _nc_status
    FROM public.inspect_nonconformities
    WHERE id=NEW.nonconformity_id
      AND inspect_organisation_id=NEW.inspect_organisation_id
      AND establishment_id=NEW.establishment_id;
    IF _nc_status IS NULL OR _nc_status IN ('closed','cancelled') THEN
      RAISE EXCEPTION 'A não conformidade não aceita novas acções'
        USING ERRCODE='check_violation';
    END IF;
    NEW.assigned_by:=_actor;
    NEW.assigned_at:=clock_timestamp();
    NEW.status:='planned';
    NEW.completion_note:=NULL;
    NEW.completed_at:=NULL;
    NEW.completed_by:=NULL;
    RETURN NEW;
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
    OR NEW.inspect_organisation_id IS DISTINCT FROM OLD.inspect_organisation_id
    OR NEW.establishment_id IS DISTINCT FROM OLD.establishment_id
    OR NEW.nonconformity_id IS DISTINCT FROM OLD.nonconformity_id
    OR NEW.action_type IS DISTINCT FROM OLD.action_type
    OR NEW.title IS DISTINCT FROM OLD.title
    OR NEW.description IS DISTINCT FROM OLD.description
    OR NEW.responsible_user_id IS DISTINCT FROM OLD.responsible_user_id
    OR NEW.assigned_by IS DISTINCT FROM OLD.assigned_by
    OR NEW.assigned_at IS DISTINCT FROM OLD.assigned_at
    OR NEW.due_at IS DISTINCT FROM OLD.due_at
    OR NEW.created_at IS DISTINCT FROM OLD.created_at
    OR NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'A identidade e atribuição da acção são imutáveis'
      USING ERRCODE='check_violation';
  END IF;

  IF NOT (
    _actor=OLD.responsible_user_id
    OR private.inspect_has_active_establishment_role(
      OLD.inspect_organisation_id,OLD.establishment_id,
      ARRAY['manager','haccp_responsible']::text[]
    )
  ) THEN
    RAISE EXCEPTION 'Sem autorização para actualizar esta acção'
      USING ERRCODE='42501';
  END IF;

  IF NOT private.inspect_is_active_establishment_member(
    OLD.inspect_organisation_id,OLD.establishment_id,_actor
  ) THEN
    RAISE EXCEPTION 'Membership do actor não está activa'
      USING ERRCODE='42501';
  END IF;

  IF NOT (
    (OLD.status='planned' AND NEW.status IN ('in_progress','completed','cancelled'))
    OR (OLD.status='in_progress' AND NEW.status IN ('completed','cancelled'))
    OR (OLD.status=NEW.status AND NEW.status IN ('planned','in_progress','cancelled'))
  ) THEN
    RAISE EXCEPTION 'Transição de estado da acção inválida'
      USING ERRCODE='check_violation';
  END IF;

  IF NEW.status='completed' THEN
    IF length(btrim(coalesce(NEW.completion_note,'')))<3 THEN
      RAISE EXCEPTION 'A conclusão exige nota de execução'
        USING ERRCODE='check_violation';
    END IF;
    NEW.completed_at:=clock_timestamp();
    NEW.completed_by:=_actor;
  ELSE
    NEW.completion_note:=NULL;
    NEW.completed_at:=NULL;
    NEW.completed_by:=NULL;
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_guard_nonconformity_action()
  FROM PUBLIC, anon, authenticated;

CREATE TRIGGER inspect_nonconformity_actions_00_guard
  BEFORE INSERT OR UPDATE ON public.inspect_nonconformity_actions
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_nonconformity_action();
CREATE TRIGGER inspect_nonconformity_actions_actor_fields
  BEFORE INSERT OR UPDATE ON public.inspect_nonconformity_actions
  FOR EACH ROW EXECUTE FUNCTION private.inspect_set_actor_fields();

CREATE OR REPLACE FUNCTION private.inspect_record_nonconformity_action_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _event_type text;
  _nc_status text;
BEGIN
  IF TG_OP='INSERT' THEN
    _event_type:='action_created';
  ELSIF NEW.status='completed' AND OLD.status IS DISTINCT FROM NEW.status THEN
    _event_type:='action_completed';
  ELSE
    _event_type:='action_updated';
  END IF;

  SELECT n.status INTO _nc_status
  FROM public.inspect_nonconformities n
  WHERE n.id=NEW.nonconformity_id
    AND n.inspect_organisation_id=NEW.inspect_organisation_id
    AND n.establishment_id=NEW.establishment_id;

  INSERT INTO public.inspect_nonconformity_events(
    inspect_organisation_id,establishment_id,nonconformity_id,
    event_type,from_status,to_status,payload,actor_id
  ) VALUES (
    NEW.inspect_organisation_id,NEW.establishment_id,NEW.nonconformity_id,
    _event_type,_nc_status,_nc_status,
    jsonb_build_object(
      'action_id',NEW.id,'action_type',NEW.action_type,'title',NEW.title,
      'responsible_user_id',NEW.responsible_user_id,'due_at',NEW.due_at,
      'status',NEW.status,'completion_note',NEW.completion_note
    ),
    (SELECT auth.uid())
  );
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_record_nonconformity_action_event()
  FROM PUBLIC, anon, authenticated;
CREATE TRIGGER inspect_nonconformity_actions_event
  AFTER INSERT OR UPDATE ON public.inspect_nonconformity_actions
  FOR EACH ROW EXECUTE FUNCTION private.inspect_record_nonconformity_action_event();

CREATE OR REPLACE FUNCTION private.inspect_sync_nonconformity_action_state()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF TG_OP='INSERT' THEN
    UPDATE public.inspect_nonconformities
    SET status='action_assigned'
    WHERE id=NEW.nonconformity_id
      AND inspect_organisation_id=NEW.inspect_organisation_id
      AND establishment_id=NEW.establishment_id
      AND status IN ('open','contained','reopened','awaiting_verification');
  ELSIF NEW.status='completed' AND OLD.status IS DISTINCT FROM NEW.status THEN
    UPDATE public.inspect_nonconformities
    SET status='awaiting_verification'
    WHERE id=NEW.nonconformity_id
      AND inspect_organisation_id=NEW.inspect_organisation_id
      AND establishment_id=NEW.establishment_id
      AND status IN ('open','contained','action_assigned','reopened');
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_sync_nonconformity_action_state()
  FROM PUBLIC, anon, authenticated;
CREATE TRIGGER inspect_nonconformity_actions_sync_nc
  AFTER INSERT OR UPDATE ON public.inspect_nonconformity_actions
  FOR EACH ROW EXECUTE FUNCTION private.inspect_sync_nonconformity_action_state();

CREATE TABLE public.inspect_nonconformity_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  nonconformity_id uuid NOT NULL,
  action_id uuid NOT NULL,
  outcome text NOT NULL CHECK(outcome IN ('effective','partially_effective','ineffective')),
  justification text NOT NULL CHECK(length(btrim(justification)) BETWEEN 3 AND 3000),
  verified_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  verified_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT inspect_nonconformity_verifications_nc_scope_fk
    FOREIGN KEY(nonconformity_id,inspect_organisation_id,establishment_id)
    REFERENCES public.inspect_nonconformities(id,inspect_organisation_id,establishment_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_nonconformity_verifications_action_fk
    FOREIGN KEY(action_id,nonconformity_id,inspect_organisation_id,establishment_id)
    REFERENCES public.inspect_nonconformity_actions(id,nonconformity_id,inspect_organisation_id,establishment_id)
    ON DELETE RESTRICT
);
CREATE INDEX inspect_nonconformity_verifications_action_idx
  ON public.inspect_nonconformity_verifications(action_id,verified_at DESC);

ALTER TABLE public.inspect_nonconformity_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_nonconformity_verifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE
  public.inspect_nonconformity_actions,
  public.inspect_nonconformity_verifications
FROM PUBLIC,anon,authenticated;

GRANT SELECT ON public.inspect_nonconformity_actions,
  public.inspect_nonconformity_verifications TO authenticated;
GRANT INSERT (
  inspect_organisation_id,establishment_id,nonconformity_id,action_type,
  title,description,responsible_user_id,due_at
) ON public.inspect_nonconformity_actions TO authenticated;
GRANT UPDATE(status,completion_note) ON public.inspect_nonconformity_actions TO authenticated;

CREATE POLICY inspect_nonconformity_actions_select
  ON public.inspect_nonconformity_actions FOR SELECT TO authenticated
  USING(private.inspect_has_active_establishment_role(
    inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible','staff']::text[]
  ));
CREATE POLICY inspect_nonconformity_actions_insert
  ON public.inspect_nonconformity_actions FOR INSERT TO authenticated
  WITH CHECK(private.inspect_has_active_establishment_role(
    inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible']::text[]
  ));
CREATE POLICY inspect_nonconformity_actions_update
  ON public.inspect_nonconformity_actions FOR UPDATE TO authenticated
  USING(
    responsible_user_id=(SELECT auth.uid())
    AND private.inspect_has_active_establishment_role(
      inspect_organisation_id,establishment_id,ARRAY['staff','manager','haccp_responsible']::text[]
    )
    OR private.inspect_has_active_establishment_role(
      inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible']::text[]
    )
  )
  WITH CHECK(
    responsible_user_id=(SELECT auth.uid())
    AND private.inspect_has_active_establishment_role(
      inspect_organisation_id,establishment_id,ARRAY['staff','manager','haccp_responsible']::text[]
    )
    OR private.inspect_has_active_establishment_role(
      inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible']::text[]
    )
  );

CREATE POLICY inspect_nonconformity_verifications_select
  ON public.inspect_nonconformity_verifications FOR SELECT TO authenticated
  USING(
    private.inspect_has_active_establishment_role(
      inspect_organisation_id,establishment_id,ARRAY['manager','haccp_responsible']::text[]
    )
    OR EXISTS(
      SELECT 1 FROM public.inspect_nonconformity_actions a
      WHERE a.id=inspect_nonconformity_verifications.action_id
        AND a.nonconformity_id=inspect_nonconformity_verifications.nonconformity_id
        AND a.inspect_organisation_id=inspect_nonconformity_verifications.inspect_organisation_id
        AND a.establishment_id=inspect_nonconformity_verifications.establishment_id
        AND a.responsible_user_id=(SELECT auth.uid())
    )
  );

CREATE OR REPLACE FUNCTION private.inspect_verify_nonconformity_action(
  _action_id uuid,
  _outcome text,
  _justification text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _action public.inspect_nonconformity_actions%ROWTYPE;
  _verification_id uuid;
BEGIN
  IF _actor IS NULL THEN
    RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501';
  END IF;
  IF _outcome IS NULL OR _outcome NOT IN ('effective','partially_effective','ineffective')
    OR length(btrim(coalesce(_justification,''))) NOT BETWEEN 3 AND 3000 THEN
    RAISE EXCEPTION 'Resultado e justificação de eficácia inválidos'
      USING ERRCODE='check_violation';
  END IF;

  SELECT * INTO _action
  FROM public.inspect_nonconformity_actions
  WHERE id=_action_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Acção inexistente' USING ERRCODE='P0002';
  END IF;
  IF NOT private.inspect_has_active_establishment_role(
    _action.inspect_organisation_id,_action.establishment_id,
    ARRAY['manager','haccp_responsible']::text[]
  ) THEN
    RAISE EXCEPTION 'Só manager/responsável HACCP pode verificar eficácia'
      USING ERRCODE='42501';
  END IF;
  IF _actor=_action.responsible_user_id THEN
    RAISE EXCEPTION 'A eficácia tem de ser verificada por pessoa diferente do executor'
      USING ERRCODE='42501';
  END IF;
  IF _action.status<>'completed' THEN
    RAISE EXCEPTION 'Só uma acção concluída pode ser verificada'
      USING ERRCODE='check_violation';
  END IF;

  INSERT INTO public.inspect_nonconformity_verifications(
    inspect_organisation_id,establishment_id,nonconformity_id,action_id,
    outcome,justification,verified_by
  ) VALUES(
    _action.inspect_organisation_id,_action.establishment_id,_action.nonconformity_id,_action.id,
    _outcome,_justification,_actor
  ) RETURNING id INTO _verification_id;

  IF _outcome IN ('ineffective','partially_effective') THEN
    UPDATE public.inspect_nonconformities
    SET status='reopened',closed_at=NULL,closure_reason=NULL
    WHERE id=_action.nonconformity_id
      AND inspect_organisation_id=_action.inspect_organisation_id
      AND establishment_id=_action.establishment_id
      AND status<>'cancelled';
  ELSE
    UPDATE public.inspect_nonconformities
    SET status='awaiting_verification'
    WHERE id=_action.nonconformity_id
      AND inspect_organisation_id=_action.inspect_organisation_id
      AND establishment_id=_action.establishment_id
      AND status IN ('action_assigned','reopened','open','contained');
  END IF;

  RETURN _verification_id;
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_verify_nonconformity_action(uuid,text,text)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.inspect_verify_nonconformity_action(uuid,text,text)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.inspect_verify_nonconformity_action(
  _action_id uuid,
  _outcome text,
  _justification text
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.inspect_verify_nonconformity_action(_action_id,_outcome,_justification);
$function$;
REVOKE ALL ON FUNCTION public.inspect_verify_nonconformity_action(uuid,text,text)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_verify_nonconformity_action(uuid,text,text)
  TO authenticated;

CREATE OR REPLACE FUNCTION private.inspect_record_nonconformity_verification_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  INSERT INTO public.inspect_nonconformity_events(
    inspect_organisation_id,establishment_id,nonconformity_id,
    event_type,from_status,to_status,payload,actor_id
  ) VALUES(
    NEW.inspect_organisation_id,NEW.establishment_id,NEW.nonconformity_id,
    CASE WHEN NEW.outcome IN ('ineffective','partially_effective') THEN 'effectiveness_failed' ELSE 'effectiveness_verified' END,
    NULL,
    (SELECT n.status FROM public.inspect_nonconformities n
      WHERE n.id=NEW.nonconformity_id
        AND n.inspect_organisation_id=NEW.inspect_organisation_id
        AND n.establishment_id=NEW.establishment_id),
    jsonb_build_object(
      'verification_id',NEW.id,'action_id',NEW.action_id,
      'outcome',NEW.outcome,'justification',NEW.justification,
      'verified_at',NEW.verified_at
    ),
    NEW.verified_by
  );
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_record_nonconformity_verification_event()
  FROM PUBLIC,anon,authenticated;
CREATE TRIGGER inspect_nonconformity_verifications_event
  AFTER INSERT ON public.inspect_nonconformity_verifications
  FOR EACH ROW EXECUTE FUNCTION private.inspect_record_nonconformity_verification_event();

CREATE OR REPLACE FUNCTION private.inspect_guard_nonconformity_verification_immutable()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'O registo de eficácia é imutável; novas verificações são novos eventos'
    USING ERRCODE='check_violation';
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_guard_nonconformity_verification_immutable()
  FROM PUBLIC,anon,authenticated;
CREATE TRIGGER inspect_nonconformity_verifications_immutable
  BEFORE UPDATE OR DELETE ON public.inspect_nonconformity_verifications
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_nonconformity_verification_immutable();

CREATE OR REPLACE FUNCTION private.inspect_guard_nonconformity_status_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.inspect_nonconformity_events(
      inspect_organisation_id,establishment_id,nonconformity_id,
      event_type,from_status,to_status,payload,actor_id
    ) VALUES(
      NEW.inspect_organisation_id,NEW.establishment_id,NEW.id,
      CASE WHEN NEW.status='reopened' THEN 'reopened' ELSE 'status_changed' END,
      OLD.status,NEW.status,'{}'::jsonb,(SELECT auth.uid())
    );
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_guard_nonconformity_status_event()
  FROM PUBLIC,anon,authenticated;
CREATE TRIGGER inspect_nonconformities_status_event
  AFTER UPDATE OF status ON public.inspect_nonconformities
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_nonconformity_status_event();

COMMENT ON TABLE public.inspect_nonconformity_actions IS
  'Acções de contenção, análise de causa, correcção e prevenção; execução declarada não equivale a eficácia verificada.';
COMMENT ON TABLE public.inspect_nonconformity_verifications IS
  'Verificações independentes e append-only da eficácia de acções concluídas.';

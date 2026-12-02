-- FKT Inspect: first phase of the single nonconformity engine.
-- Repository/CI only. Do not apply to the remote project without explicit approval.
-- Source links and corrective actions are deliberately separate follow-up migrations.

CREATE TABLE public.inspect_nonconformities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  reference_code text NOT NULL
    CHECK (length(btrim(reference_code)) BETWEEN 1 AND 80),
  title text NOT NULL
    CHECK (length(btrim(title)) BETWEEN 3 AND 240),
  description text NOT NULL
    CHECK (length(btrim(description)) BETWEEN 3 AND 10000),
  severity_code text NULL
    CHECK (severity_code IS NULL OR length(btrim(severity_code)) BETWEEN 1 AND 50),
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN (
      'open','contained','action_assigned','awaiting_verification',
      'closed','reopened','cancelled'
    )),
  detected_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  detected_by uuid NOT NULL DEFAULT auth.uid()
    REFERENCES auth.users(id) ON DELETE RESTRICT,
  due_at timestamptz NULL,
  closed_at timestamptz NULL,
  closure_reason text NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  created_by uuid NOT NULL DEFAULT auth.uid()
    REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_by uuid NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  CONSTRAINT inspect_nonconformities_establishment_org_fk
    FOREIGN KEY (establishment_id, inspect_organisation_id)
    REFERENCES public.inspect_establishments (id, inspect_organisation_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_nonconformities_id_scope_unique
    UNIQUE (id, inspect_organisation_id, establishment_id),
  CONSTRAINT inspect_nonconformities_reference_unique
    UNIQUE (establishment_id, reference_code),
  CONSTRAINT inspect_nonconformities_closure_check
    CHECK (
      (status IN ('closed','cancelled') AND closed_at IS NOT NULL
        AND length(btrim(coalesce(closure_reason,''))) BETWEEN 3 AND 2000)
      OR
      (status NOT IN ('closed','cancelled') AND closed_at IS NULL
        AND closure_reason IS NULL)
    )
);

CREATE INDEX inspect_nonconformities_scope_status_idx
  ON public.inspect_nonconformities
    (inspect_organisation_id, establishment_id, status, detected_at DESC);
CREATE INDEX inspect_nonconformities_due_idx
  ON public.inspect_nonconformities
    (inspect_organisation_id, establishment_id, due_at)
  WHERE due_at IS NOT NULL;

CREATE TABLE public.inspect_nonconformity_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  nonconformity_id uuid NOT NULL,
  event_type text NOT NULL
    CHECK (event_type IN ('created','updated','status_changed','reopened','cancelled')),
  from_status text NULL,
  to_status text NOT NULL
    CHECK (to_status IN (
      'open','contained','action_assigned','awaiting_verification',
      'closed','reopened','cancelled'
    )),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(payload) = 'object'),
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT inspect_nonconformity_events_source_fk
    FOREIGN KEY (nonconformity_id, inspect_organisation_id, establishment_id)
    REFERENCES public.inspect_nonconformities (id, inspect_organisation_id, establishment_id)
    ON DELETE RESTRICT
);
CREATE INDEX inspect_nonconformity_events_history_idx
  ON public.inspect_nonconformity_events
    (nonconformity_id, occurred_at DESC, id);

-- The initial phase only permits creation in the open state. Later transitions
-- will be exposed through reviewed RPCs, never through direct status updates.
CREATE OR REPLACE FUNCTION private.inspect_guard_nonconformity_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, auth
AS $function$
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE = '42501';
  END IF;
  NEW.detected_by := (SELECT auth.uid());
  NEW.detected_at := clock_timestamp();
  NEW.status := 'open';
  NEW.closed_at := NULL;
  NEW.closure_reason := NULL;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_guard_nonconformity_insert()
  FROM PUBLIC, anon, authenticated;

CREATE TRIGGER inspect_nonconformities_00_guard
  BEFORE INSERT ON public.inspect_nonconformities
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_nonconformity_insert();

CREATE TRIGGER inspect_nonconformities_actor_fields
  BEFORE INSERT OR UPDATE ON public.inspect_nonconformities
  FOR EACH ROW EXECUTE FUNCTION private.inspect_set_actor_fields();

CREATE OR REPLACE FUNCTION private.inspect_record_nonconformity_created()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  INSERT INTO public.inspect_nonconformity_events (
    inspect_organisation_id, establishment_id, nonconformity_id,
    event_type, from_status, to_status, payload, actor_id
  ) VALUES (
    NEW.inspect_organisation_id, NEW.establishment_id, NEW.id,
    'created', NULL, NEW.status,
    jsonb_build_object(
      'reference_code', NEW.reference_code,
      'title', NEW.title,
      'description', NEW.description,
      'severity_code', NEW.severity_code,
      'due_at', NEW.due_at
    ),
    (SELECT auth.uid())
  );
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_record_nonconformity_created()
  FROM PUBLIC, anon, authenticated;

CREATE TRIGGER inspect_nonconformities_created_event
  AFTER INSERT ON public.inspect_nonconformities
  FOR EACH ROW EXECUTE FUNCTION private.inspect_record_nonconformity_created();

CREATE OR REPLACE FUNCTION private.inspect_guard_nonconformity_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'O histórico de não conformidades é imutável'
    USING ERRCODE = 'check_violation';
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_guard_nonconformity_event()
  FROM PUBLIC, anon, authenticated;

CREATE TRIGGER inspect_nonconformity_events_immutable
  BEFORE UPDATE OR DELETE ON public.inspect_nonconformity_events
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_nonconformity_event();

ALTER TABLE public.inspect_nonconformities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_nonconformity_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE
  public.inspect_nonconformities,
  public.inspect_nonconformity_events
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE
  public.inspect_nonconformities,
  public.inspect_nonconformity_events
TO authenticated;

GRANT INSERT (
  inspect_organisation_id, establishment_id, reference_code,
  title, description, severity_code, due_at
) ON public.inspect_nonconformities TO authenticated;

CREATE POLICY inspect_nonconformities_select_management
  ON public.inspect_nonconformities
  FOR SELECT TO authenticated
  USING (
    private.inspect_has_active_establishment_role(
      inspect_organisation_id, establishment_id,
      ARRAY['manager','haccp_responsible']::text[]
    )
  );

CREATE POLICY inspect_nonconformities_insert_management
  ON public.inspect_nonconformities
  FOR INSERT TO authenticated
  WITH CHECK (
    private.inspect_has_active_establishment_role(
      inspect_organisation_id, establishment_id,
      ARRAY['manager','haccp_responsible']::text[]
    )
  );

CREATE POLICY inspect_nonconformity_events_select_management
  ON public.inspect_nonconformity_events
  FOR SELECT TO authenticated
  USING (
    private.inspect_has_active_establishment_role(
      inspect_organisation_id, establishment_id,
      ARRAY['manager','haccp_responsible']::text[]
    )
  );

COMMENT ON TABLE public.inspect_nonconformities IS
  'Motor único Inspect para não conformidades de auditoria e desvios operacionais. Esta primeira fase cria registos abertos; origens tipadas e acções são fases seguintes.';
COMMENT ON TABLE public.inspect_nonconformity_events IS
  'Histórico append-only das não conformidades, gerado no servidor.';

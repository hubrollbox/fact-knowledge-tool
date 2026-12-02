-- FKT Inspect: typed evidence links on the central NC record.
-- Local/CI only. Do not apply to the remote Supabase project without explicit approval.

ALTER TABLE public.inspect_audit_evidence
  ADD CONSTRAINT inspect_audit_evidence_id_scope_unique
  UNIQUE (id,inspect_organisation_id,establishment_id);
ALTER TABLE public.inspect_record_evidence
  ADD CONSTRAINT inspect_record_evidence_id_scope_unique
  UNIQUE (id,inspect_organisation_id,establishment_id);

ALTER TABLE public.inspect_nonconformity_events
  DROP CONSTRAINT inspect_nonconformity_events_event_type_check;
ALTER TABLE public.inspect_nonconformity_events
  ADD CONSTRAINT inspect_nonconformity_events_event_type_check
  CHECK (event_type IN (
    'created','updated','status_changed','reopened','cancelled','source_linked',
    'action_created','action_updated','action_completed',
    'effectiveness_verified','effectiveness_failed','evidence_linked'
  ));

CREATE TABLE public.inspect_nonconformity_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  nonconformity_id uuid NOT NULL,
  source_kind text NOT NULL CHECK(source_kind IN ('audit_evidence','operational_evidence')),
  audit_evidence_id uuid NULL,
  record_evidence_id uuid NULL,
  link_note text NULL CHECK(link_note IS NULL OR length(link_note)<=2000),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,

  CONSTRAINT inspect_nonconformity_evidence_nc_scope_fk
    FOREIGN KEY(nonconformity_id,inspect_organisation_id,establishment_id)
    REFERENCES public.inspect_nonconformities(id,inspect_organisation_id,establishment_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_nonconformity_evidence_audit_fk
    FOREIGN KEY(audit_evidence_id,inspect_organisation_id,establishment_id)
    REFERENCES public.inspect_audit_evidence(id,inspect_organisation_id,establishment_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_nonconformity_evidence_operational_fk
    FOREIGN KEY(record_evidence_id,inspect_organisation_id,establishment_id)
    REFERENCES public.inspect_record_evidence(id,inspect_organisation_id,establishment_id)
    ON DELETE RESTRICT,
  CONSTRAINT inspect_nonconformity_evidence_exactly_one_source_check
    CHECK(
      (source_kind='audit_evidence' AND audit_evidence_id IS NOT NULL AND record_evidence_id IS NULL)
      OR
      (source_kind='operational_evidence' AND record_evidence_id IS NOT NULL AND audit_evidence_id IS NULL)
    )
);

CREATE UNIQUE INDEX inspect_nonconformity_evidence_audit_unique
  ON public.inspect_nonconformity_evidence(nonconformity_id,audit_evidence_id)
  WHERE audit_evidence_id IS NOT NULL;
CREATE UNIQUE INDEX inspect_nonconformity_evidence_operational_unique
  ON public.inspect_nonconformity_evidence(nonconformity_id,record_evidence_id)
  WHERE record_evidence_id IS NOT NULL;
CREATE INDEX inspect_nonconformity_evidence_scope_idx
  ON public.inspect_nonconformity_evidence(
    inspect_organisation_id,establishment_id,nonconformity_id,created_at DESC
  );

ALTER TABLE public.inspect_nonconformity_evidence ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.inspect_nonconformity_evidence
  FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.inspect_nonconformity_evidence TO authenticated;
GRANT INSERT(
  inspect_organisation_id,establishment_id,nonconformity_id,source_kind,
  audit_evidence_id,record_evidence_id,link_note
) ON public.inspect_nonconformity_evidence TO authenticated;

CREATE POLICY inspect_nonconformity_evidence_select
  ON public.inspect_nonconformity_evidence FOR SELECT TO authenticated
  USING(
    private.inspect_has_active_establishment_role(
      inspect_organisation_id,establishment_id,
      ARRAY['manager','haccp_responsible']::text[]
    )
    OR EXISTS(
      SELECT 1 FROM public.inspect_nonconformity_actions a
      WHERE a.nonconformity_id=inspect_nonconformity_evidence.nonconformity_id
        AND a.inspect_organisation_id=inspect_nonconformity_evidence.inspect_organisation_id
        AND a.establishment_id=inspect_nonconformity_evidence.establishment_id
        AND a.responsible_user_id=(SELECT auth.uid())
        AND private.inspect_has_active_establishment_role(
          a.inspect_organisation_id,a.establishment_id,ARRAY['staff','manager','haccp_responsible']::text[]
        )
    )
  );

CREATE POLICY inspect_nonconformity_evidence_insert
  ON public.inspect_nonconformity_evidence FOR INSERT TO authenticated
  WITH CHECK(
    private.inspect_has_active_establishment_role(
      inspect_organisation_id,establishment_id,
      ARRAY['manager','haccp_responsible']::text[]
    )
  );

CREATE OR REPLACE FUNCTION private.inspect_record_nonconformity_evidence_link()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _nc_status text;
BEGIN
  SELECT n.status INTO _nc_status
  FROM public.inspect_nonconformities n
  WHERE n.id=NEW.nonconformity_id
    AND n.inspect_organisation_id=NEW.inspect_organisation_id
    AND n.establishment_id=NEW.establishment_id;

  INSERT INTO public.inspect_nonconformity_events(
    inspect_organisation_id,establishment_id,nonconformity_id,
    event_type,from_status,to_status,payload,actor_id
  ) VALUES(
    NEW.inspect_organisation_id,NEW.establishment_id,NEW.nonconformity_id,
    'evidence_linked',_nc_status,_nc_status,
    jsonb_build_object(
      'evidence_link_id',NEW.id,
      'source_kind',NEW.source_kind,
      'evidence_id',coalesce(NEW.audit_evidence_id,NEW.record_evidence_id)
    ),
    (SELECT auth.uid())
  );
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_record_nonconformity_evidence_link()
  FROM PUBLIC,anon,authenticated;
CREATE TRIGGER inspect_nonconformity_evidence_event
  AFTER INSERT ON public.inspect_nonconformity_evidence
  FOR EACH ROW EXECUTE FUNCTION private.inspect_record_nonconformity_evidence_link();

CREATE OR REPLACE FUNCTION private.inspect_guard_nonconformity_evidence_immutable()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'A evidência ligada a uma não conformidade é imutável'
    USING ERRCODE='check_violation';
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_guard_nonconformity_evidence_immutable()
  FROM PUBLIC,anon,authenticated;
CREATE TRIGGER inspect_nonconformity_evidence_immutable
  BEFORE UPDATE OR DELETE ON public.inspect_nonconformity_evidence
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_nonconformity_evidence_immutable();

COMMENT ON TABLE public.inspect_nonconformity_evidence IS
  'Associa evidência privada de auditoria ou de registo operacional à NC, sem copiar ficheiros nem alargar as permissões de Storage da origem.';

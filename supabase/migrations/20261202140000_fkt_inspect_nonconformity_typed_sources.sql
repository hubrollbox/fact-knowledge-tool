-- FKT Inspect: typed, tenant-safe source links for the single NC engine.
-- Local/CI only. Do not apply to the remote Supabase project without explicit approval.

-- Lot events have globally unique IDs, but typed FKs also require a declared
-- candidate key that carries the organisation and establishment scope.
ALTER TABLE public.inspect_lot_events
  ADD CONSTRAINT inspect_lot_events_id_scope_unique
  UNIQUE (id, inspect_organisation_id, establishment_id);

-- One NC can reference multiple distinct source records over its lifecycle,
-- but each link points to exactly one operational/audit source.
ALTER TABLE public.inspect_nonconformity_events
  DROP CONSTRAINT inspect_nonconformity_events_event_type_check;
ALTER TABLE public.inspect_nonconformity_events
  ADD CONSTRAINT inspect_nonconformity_events_event_type_check
  CHECK (event_type IN (
    'created','updated','status_changed','reopened','cancelled','source_linked'
  ));

CREATE TABLE public.inspect_nonconformity_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  establishment_id uuid NOT NULL,
  nonconformity_id uuid NOT NULL,
  source_kind text NOT NULL CHECK (source_kind IN (
    'audit_result','monitoring_record','cleaning_record','receipt_item','lot_event'
  )),
  source_audit_id uuid NULL,
  source_audit_result_id uuid NULL,
  source_monitoring_record_id uuid NULL,
  source_cleaning_record_id uuid NULL,
  source_receipt_item_id uuid NULL,
  source_lot_event_id uuid NULL,
  link_note text NULL CHECK (link_note IS NULL OR length(link_note) <= 2000),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  created_by uuid NOT NULL DEFAULT auth.uid()
    REFERENCES auth.users(id) ON DELETE RESTRICT,

  CONSTRAINT inspect_nonconformity_sources_nc_scope_fk
    FOREIGN KEY (nonconformity_id, inspect_organisation_id, establishment_id)
    REFERENCES public.inspect_nonconformities(id, inspect_organisation_id, establishment_id)
    ON DELETE RESTRICT,

  CONSTRAINT inspect_nonconformity_sources_audit_scope_fk
    FOREIGN KEY (source_audit_id, inspect_organisation_id, establishment_id)
    REFERENCES public.inspect_audits(id, inspect_organisation_id, establishment_id)
    ON DELETE RESTRICT,

  CONSTRAINT inspect_nonconformity_sources_audit_result_fk
    FOREIGN KEY (source_audit_result_id, source_audit_id, inspect_organisation_id)
    REFERENCES public.inspect_audit_results(id, audit_id, inspect_organisation_id)
    ON DELETE RESTRICT,

  CONSTRAINT inspect_nonconformity_sources_monitoring_fk
    FOREIGN KEY (source_monitoring_record_id, inspect_organisation_id, establishment_id)
    REFERENCES public.inspect_monitoring_records(id, inspect_organisation_id, establishment_id)
    ON DELETE RESTRICT,

  CONSTRAINT inspect_nonconformity_sources_cleaning_fk
    FOREIGN KEY (source_cleaning_record_id, inspect_organisation_id, establishment_id)
    REFERENCES public.inspect_cleaning_records(id, inspect_organisation_id, establishment_id)
    ON DELETE RESTRICT,

  CONSTRAINT inspect_nonconformity_sources_receipt_fk
    FOREIGN KEY (source_receipt_item_id, inspect_organisation_id, establishment_id)
    REFERENCES public.inspect_receipt_items(id, inspect_organisation_id, establishment_id)
    ON DELETE RESTRICT,

  CONSTRAINT inspect_nonconformity_sources_lot_event_fk
    FOREIGN KEY (source_lot_event_id, inspect_organisation_id, establishment_id)
    REFERENCES public.inspect_lot_events(id, inspect_organisation_id, establishment_id)
    ON DELETE RESTRICT,

  CONSTRAINT inspect_nonconformity_sources_exactly_one_source_check
    CHECK (
      num_nonnulls(
        source_audit_result_id,
        source_monitoring_record_id,
        source_cleaning_record_id,
        source_receipt_item_id,
        source_lot_event_id
      ) = 1
      AND (
        (source_kind = 'audit_result'
          AND source_audit_id IS NOT NULL
          AND source_audit_result_id IS NOT NULL
          AND num_nonnulls(source_monitoring_record_id,source_cleaning_record_id,source_receipt_item_id,source_lot_event_id)=0)
        OR
        (source_kind = 'monitoring_record'
          AND source_audit_id IS NULL AND source_audit_result_id IS NULL
          AND source_monitoring_record_id IS NOT NULL)
        OR
        (source_kind = 'cleaning_record'
          AND source_audit_id IS NULL AND source_audit_result_id IS NULL
          AND source_cleaning_record_id IS NOT NULL)
        OR
        (source_kind = 'receipt_item'
          AND source_audit_id IS NULL AND source_audit_result_id IS NULL
          AND source_receipt_item_id IS NOT NULL)
        OR
        (source_kind = 'lot_event'
          AND source_audit_id IS NULL AND source_audit_result_id IS NULL
          AND source_lot_event_id IS NOT NULL)
      )
    )
);

CREATE UNIQUE INDEX inspect_nonconformity_sources_audit_result_unique
  ON public.inspect_nonconformity_sources(source_audit_result_id)
  WHERE source_audit_result_id IS NOT NULL;
CREATE UNIQUE INDEX inspect_nonconformity_sources_monitoring_unique
  ON public.inspect_nonconformity_sources(source_monitoring_record_id)
  WHERE source_monitoring_record_id IS NOT NULL;
CREATE UNIQUE INDEX inspect_nonconformity_sources_cleaning_unique
  ON public.inspect_nonconformity_sources(source_cleaning_record_id)
  WHERE source_cleaning_record_id IS NOT NULL;
CREATE UNIQUE INDEX inspect_nonconformity_sources_receipt_unique
  ON public.inspect_nonconformity_sources(source_receipt_item_id)
  WHERE source_receipt_item_id IS NOT NULL;
CREATE UNIQUE INDEX inspect_nonconformity_sources_lot_event_unique
  ON public.inspect_nonconformity_sources(source_lot_event_id)
  WHERE source_lot_event_id IS NOT NULL;

CREATE INDEX inspect_nonconformity_sources_nc_idx
  ON public.inspect_nonconformity_sources(
    inspect_organisation_id, establishment_id, nonconformity_id, created_at DESC
  );

ALTER TABLE public.inspect_nonconformity_sources ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.inspect_nonconformity_sources
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.inspect_nonconformity_sources TO authenticated;
GRANT INSERT (
  inspect_organisation_id, establishment_id, nonconformity_id, source_kind,
  source_audit_id, source_audit_result_id, source_monitoring_record_id,
  source_cleaning_record_id, source_receipt_item_id, source_lot_event_id, link_note
) ON public.inspect_nonconformity_sources TO authenticated;

CREATE POLICY inspect_nonconformity_sources_select_management
  ON public.inspect_nonconformity_sources
  FOR SELECT TO authenticated
  USING (
    private.inspect_has_active_establishment_role(
      inspect_organisation_id, establishment_id,
      ARRAY['manager','haccp_responsible']::text[]
    )
  );
CREATE POLICY inspect_nonconformity_sources_insert_management
  ON public.inspect_nonconformity_sources
  FOR INSERT TO authenticated
  WITH CHECK (
    private.inspect_has_active_establishment_role(
      inspect_organisation_id, establishment_id,
      ARRAY['manager','haccp_responsible']::text[]
    )
  );

CREATE OR REPLACE FUNCTION private.inspect_record_nonconformity_source_link()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  INSERT INTO public.inspect_nonconformity_events (
    inspect_organisation_id, establishment_id, nonconformity_id,
    event_type, from_status, to_status, payload, actor_id
  )
  SELECT
    n.inspect_organisation_id, n.establishment_id, n.id,
    'source_linked', n.status, n.status,
    jsonb_build_object(
      'source_kind', NEW.source_kind,
      'source_link_id', NEW.id,
      'source_record_id', coalesce(
        NEW.source_audit_result_id,
        NEW.source_monitoring_record_id,
        NEW.source_cleaning_record_id,
        NEW.source_receipt_item_id,
        NEW.source_lot_event_id
      ),
      'source_audit_id', NEW.source_audit_id
    ),
    (SELECT auth.uid())
  FROM public.inspect_nonconformities n
  WHERE n.id = NEW.nonconformity_id
    AND n.inspect_organisation_id = NEW.inspect_organisation_id
    AND n.establishment_id = NEW.establishment_id;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_record_nonconformity_source_link()
  FROM PUBLIC, anon, authenticated;
CREATE TRIGGER inspect_nonconformity_sources_event
  AFTER INSERT ON public.inspect_nonconformity_sources
  FOR EACH ROW EXECUTE FUNCTION private.inspect_record_nonconformity_source_link();

CREATE OR REPLACE FUNCTION private.inspect_guard_nonconformity_source_immutable()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'A origem ligada a uma não conformidade é imutável'
    USING ERRCODE = 'check_violation';
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_guard_nonconformity_source_immutable()
  FROM PUBLIC, anon, authenticated;
CREATE TRIGGER inspect_nonconformity_sources_immutable
  BEFORE UPDATE OR DELETE ON public.inspect_nonconformity_sources
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_nonconformity_source_immutable();

COMMENT ON TABLE public.inspect_nonconformity_sources IS
  'Ligações tipadas e tenant-safe entre NC e resultados de auditoria, monitorização, higienização, recepção ou eventos de lote.';

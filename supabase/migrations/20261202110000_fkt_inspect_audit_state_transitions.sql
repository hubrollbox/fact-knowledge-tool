-- FKT Inspect: controlled audit state transitions with append-only history.
-- Local/CI only. Do not apply remotely without explicit approval.

CREATE TABLE public.inspect_audit_state_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspect_organisation_id uuid NOT NULL,
  audit_id uuid NOT NULL,
  from_status text NOT NULL CHECK (from_status IN (
    'draft','in_progress','in_review','changes_requested','approved','submitted','closed','cancelled'
  )),
  to_status text NOT NULL CHECK (to_status IN (
    'draft','in_progress','in_review','changes_requested','approved','submitted','closed','cancelled'
  )),
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  reason text NULL CHECK (reason IS NULL OR length(btrim(reason)) BETWEEN 3 AND 1000),
  transaction_id bigint NOT NULL DEFAULT txid_current(),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT inspect_audit_state_events_audit_scope_fk
    FOREIGN KEY (audit_id,inspect_organisation_id)
    REFERENCES public.inspect_audits(id,inspect_organisation_id) ON DELETE RESTRICT,
  CONSTRAINT inspect_audit_state_events_transition_check CHECK (from_status <> to_status)
);

CREATE INDEX inspect_audit_state_events_history_idx
  ON public.inspect_audit_state_events(audit_id,created_at DESC);

ALTER TABLE public.inspect_audit_state_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.inspect_audit_state_events FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.inspect_audit_state_events TO authenticated;

CREATE POLICY inspect_audit_state_events_select_assigned
  ON public.inspect_audit_state_events FOR SELECT TO authenticated
  USING (private.inspect_can_read_audit(audit_id));

CREATE OR REPLACE FUNCTION private.inspect_guard_audit_state_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'O histórico de transições é imutável'
    USING ERRCODE='check_violation';
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_guard_audit_state_event() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER inspect_audit_state_events_immutable
  BEFORE UPDATE OR DELETE ON public.inspect_audit_state_events
  FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_audit_state_event();

-- Permit state/timestamp changes only when a trusted transition RPC has written
-- the matching event in this same database transaction.
CREATE OR REPLACE FUNCTION private.inspect_guard_audit_identity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
DECLARE
  _operator_name text;
  _operator_tax_identifier text;
  _has_transition_event boolean := false;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NULL THEN
      RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE = '42501';
    END IF;
    IF NEW.status <> 'draft'
      OR NEW.started_at IS NOT NULL
      OR NEW.completed_at IS NOT NULL
      OR NEW.submitted_at IS NOT NULL
      OR NEW.closed_at IS NOT NULL THEN
      RAISE EXCEPTION 'Uma auditoria nova começa em draft'
        USING ERRCODE = 'check_violation';
    END IF;

    IF NEW.operator_party_id IS NOT NULL THEN
      SELECT p.display_name,
             CASE WHEN p.tax_identifier IS NULL THEN NULL
               ELSE concat_ws(':',p.tax_country_code,p.tax_identifier) END
        INTO _operator_name,_operator_tax_identifier
      FROM public.inspect_parties p
      WHERE p.id = NEW.operator_party_id
        AND p.inspect_organisation_id = NEW.inspect_organisation_id
        AND p.status = 'active';
      IF _operator_name IS NULL THEN
        RAISE EXCEPTION 'Operador inexistente, inactivo ou fora da organização'
          USING ERRCODE = '23503';
      END IF;
      NEW.operator_name_snapshot := _operator_name;
      NEW.operator_tax_identifier_snapshot := _operator_tax_identifier;
      NEW.operator_identity_pending_reason := NULL;
    ELSE
      NEW.operator_name_snapshot := NULL;
      NEW.operator_tax_identifier_snapshot := NULL;
      IF length(btrim(coalesce(NEW.operator_identity_pending_reason,''))) NOT BETWEEN 3 AND 1000 THEN
        RAISE EXCEPTION 'Justifique porque o operador não está identificado'
          USING ERRCODE = '22023';
      END IF;
    END IF;
    NEW.created_by := auth.uid();
    NEW.updated_by := auth.uid();
    RETURN NEW;
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
    OR NEW.inspect_organisation_id IS DISTINCT FROM OLD.inspect_organisation_id
    OR NEW.establishment_id IS DISTINCT FROM OLD.establishment_id
    OR NEW.contract_client_id IS DISTINCT FROM OLD.contract_client_id
    OR NEW.client_establishment_id IS DISTINCT FROM OLD.client_establishment_id
    OR NEW.operator_party_id IS DISTINCT FROM OLD.operator_party_id
    OR NEW.operator_name_snapshot IS DISTINCT FROM OLD.operator_name_snapshot
    OR NEW.operator_tax_identifier_snapshot IS DISTINCT FROM OLD.operator_tax_identifier_snapshot
    OR NEW.operator_identity_pending_reason IS DISTINCT FROM OLD.operator_identity_pending_reason
    OR NEW.template_version_id IS DISTINCT FROM OLD.template_version_id
    OR NEW.created_at IS DISTINCT FROM OLD.created_at
    OR NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'A identidade da auditoria é imutável'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status
    OR NEW.started_at IS DISTINCT FROM OLD.started_at
    OR NEW.completed_at IS DISTINCT FROM OLD.completed_at
    OR NEW.submitted_at IS DISTINCT FROM OLD.submitted_at
    OR NEW.closed_at IS DISTINCT FROM OLD.closed_at THEN
    IF current_user <> 'postgres' OR auth.uid() IS NULL THEN
      RAISE EXCEPTION 'O estado da auditoria só pode mudar pela operação de transição'
        USING ERRCODE = '42501';
    END IF;
    SELECT EXISTS (
      SELECT 1 FROM public.inspect_audit_state_events ev
      WHERE ev.audit_id=OLD.id
        AND ev.inspect_organisation_id=OLD.inspect_organisation_id
        AND ev.from_status=OLD.status
        AND ev.to_status=NEW.status
        AND ev.actor_id=auth.uid()
        AND ev.transaction_id=txid_current()
    ) INTO _has_transition_event;
    IF NOT _has_transition_event THEN
      RAISE EXCEPTION 'Falta o evento de transição correspondente'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  NEW.updated_at := clock_timestamp();
  NEW.updated_by := auth.uid();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION private.inspect_transition_audit(
  _audit_id uuid,
  _target_status text,
  _reason text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _actor uuid := (SELECT auth.uid());
  _audit public.inspect_audits%ROWTYPE;
  _event_id uuid;
  _missing_mandatory integer;
  _allowed boolean := false;
BEGIN
  IF _actor IS NULL THEN
    RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501';
  END IF;
  IF _target_status NOT IN (
    'in_progress','in_review','changes_requested','approved','cancelled'
  ) THEN
    RAISE EXCEPTION 'Transição indisponível: a submissão e o fecho dependem de snapshots e relatórios'
      USING ERRCODE='22023';
  END IF;
  IF _reason IS NOT NULL AND length(btrim(_reason)) NOT BETWEEN 3 AND 1000 THEN
    RAISE EXCEPTION 'O motivo deve ter entre 3 e 1000 caracteres'
      USING ERRCODE='22023';
  END IF;
  IF _target_status IN ('changes_requested','cancelled')
    AND length(btrim(coalesce(_reason,''))) NOT BETWEEN 3 AND 1000 THEN
    RAISE EXCEPTION 'Esta transição exige um motivo'
      USING ERRCODE='22023';
  END IF;

  SELECT * INTO _audit
  FROM public.inspect_audits a
  WHERE a.id=_audit_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Auditoria inexistente' USING ERRCODE='P0002';
  END IF;

  IF _audit.status='draft' AND _target_status='in_progress' THEN
    _allowed := private.inspect_has_active_audit_assignment(_audit_id,ARRAY['auditor']);
  ELSIF _audit.status='in_progress' AND _target_status='in_review' THEN
    _allowed := private.inspect_has_active_audit_assignment(_audit_id,ARRAY['auditor']);
  ELSIF _audit.status='changes_requested' AND _target_status='in_review' THEN
    _allowed := private.inspect_has_active_audit_assignment(_audit_id,ARRAY['auditor']);
  ELSIF _audit.status='in_review' AND _target_status IN ('changes_requested','approved') THEN
    _allowed := private.inspect_has_active_audit_assignment(_audit_id,ARRAY['reviewer']);
  ELSIF _target_status='cancelled'
    AND _audit.status IN ('draft','in_progress','in_review','changes_requested','approved') THEN
    _allowed := private.inspect_is_audit_workspace_manager(_audit_id);
  END IF;

  IF NOT _allowed THEN
    RAISE EXCEPTION 'Transição não permitida para o papel ou estado actual'
      USING ERRCODE='42501';
  END IF;

  IF _target_status='in_review' THEN
    SELECT count(*)::integer INTO _missing_mandatory
    FROM public.inspect_audit_criteria c
    LEFT JOIN public.inspect_audit_results r
      ON r.audit_id=_audit_id AND r.criterion_id=c.id
    WHERE c.template_version_id=_audit.template_version_id
      AND c.is_mandatory
      AND r.id IS NULL;
    IF _missing_mandatory > 0 THEN
      RAISE EXCEPTION 'Existem % critérios obrigatórios sem resultado',_missing_mandatory
        USING ERRCODE='check_violation';
    END IF;
  END IF;

  INSERT INTO public.inspect_audit_state_events(
    inspect_organisation_id,audit_id,from_status,to_status,actor_id,reason,transaction_id
  ) VALUES (
    _audit.inspect_organisation_id,_audit.id,_audit.status,_target_status,_actor,
    nullif(btrim(_reason),''),txid_current()
  ) RETURNING id INTO _event_id;

  UPDATE public.inspect_audits
  SET status=_target_status,
      started_at=CASE WHEN _target_status='in_progress' THEN clock_timestamp() ELSE started_at END,
      completed_at=CASE
        WHEN _target_status='in_review' THEN clock_timestamp()
        WHEN _target_status='changes_requested' THEN NULL
        ELSE completed_at
      END
  WHERE id=_audit_id;

  RETURN _event_id;
END;
$function$;

REVOKE ALL ON FUNCTION private.inspect_transition_audit(uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.inspect_transition_audit(uuid,text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.inspect_transition_audit(
  _audit_id uuid,
  _target_status text,
  _reason text DEFAULT NULL
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.inspect_transition_audit(_audit_id,_target_status,_reason);
$function$;

REVOKE ALL ON FUNCTION public.inspect_transition_audit(uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inspect_transition_audit(uuid,text,text) TO authenticated;

COMMENT ON TABLE public.inspect_audit_state_events IS
  'Histórico append-only das transições internas da auditoria; cada transição é autorizada por estado e papel.';
COMMENT ON FUNCTION public.inspect_transition_audit(uuid,text,text) IS
  'Executa transições internas autorizadas. Submissão/fecho ficam bloqueados até existir snapshot imutável e relatório.';

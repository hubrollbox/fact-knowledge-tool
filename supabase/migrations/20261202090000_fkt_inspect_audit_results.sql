-- FKT Inspect: criterion-level audit results with tenant/version integrity.
-- Only the assigned auditor may write while the audit is in progress or returned for changes.
-- Local/CI only; do not apply remotely without explicit approval.
CREATE TABLE public.inspect_audit_results (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 inspect_organisation_id uuid NOT NULL,
 audit_id uuid NOT NULL,
 template_version_id uuid NOT NULL,
 criterion_id uuid NOT NULL,
 result_status text NOT NULL CHECK (result_status IN ('compliant','non_compliant','not_applicable','not_verified')),
 observation text,
 justification text,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 updated_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
 CONSTRAINT inspect_audit_results_id_audit_org_version_unique UNIQUE(id,audit_id,inspect_organisation_id,template_version_id),
 CONSTRAINT inspect_audit_results_id_audit_org_unique UNIQUE(id,audit_id,inspect_organisation_id),
 CONSTRAINT inspect_audit_results_audit_criterion_unique UNIQUE(audit_id,criterion_id),
 CONSTRAINT inspect_audit_results_audit_version_org_fk FOREIGN KEY(audit_id,inspect_organisation_id,template_version_id)
  REFERENCES public.inspect_audits(id,inspect_organisation_id,template_version_id) ON DELETE RESTRICT,
 CONSTRAINT inspect_audit_results_criterion_version_org_fk FOREIGN KEY(criterion_id,template_version_id,inspect_organisation_id)
  REFERENCES public.inspect_audit_criteria(id,template_version_id,inspect_organisation_id) ON DELETE RESTRICT,
 CONSTRAINT inspect_audit_results_not_applicable_reason_check CHECK(result_status<>'not_applicable' OR length(btrim(coalesce(justification,''))) BETWEEN 3 AND 2000),
 CONSTRAINT inspect_audit_results_not_verified_reason_check CHECK(result_status<>'not_verified' OR length(btrim(coalesce(justification,''))) BETWEEN 3 AND 2000),
 CONSTRAINT inspect_audit_results_text_length_check CHECK((observation IS NULL OR length(observation)<=10000) AND (justification IS NULL OR length(justification)<=2000))
);
CREATE INDEX inspect_audit_results_audit_idx ON public.inspect_audit_results(audit_id,inspect_organisation_id);
CREATE INDEX inspect_audit_results_criterion_idx ON public.inspect_audit_results(criterion_id,template_version_id,inspect_organisation_id);

CREATE TABLE public.inspect_audit_result_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 inspect_organisation_id uuid NOT NULL,
 audit_id uuid NOT NULL,
 result_id uuid NOT NULL,
 event_type text NOT NULL CHECK(event_type IN ('created','updated')),
 from_status text,
 to_status text NOT NULL CHECK(to_status IN ('compliant','non_compliant','not_applicable','not_verified')),
 from_observation text,
 to_observation text,
 from_justification text,
 to_justification text,
 actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 CONSTRAINT inspect_audit_result_events_result_fk FOREIGN KEY(result_id,audit_id,inspect_organisation_id)
  REFERENCES public.inspect_audit_results(id,audit_id,inspect_organisation_id) ON DELETE RESTRICT
);
CREATE INDEX inspect_audit_result_events_history_idx ON public.inspect_audit_result_events(result_id,created_at DESC);

CREATE OR REPLACE FUNCTION private.inspect_can_edit_audit_results(_audit_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $function$
 SELECT (SELECT auth.uid()) IS NOT NULL
 AND private.inspect_has_active_audit_assignment(_audit_id,ARRAY['auditor'])
 AND EXISTS (
  SELECT 1 FROM public.inspect_audits a
  JOIN public.inspect_organisations io ON io.id=a.inspect_organisation_id
  JOIN public.inspect_establishments e ON e.id=a.establishment_id AND e.inspect_organisation_id=a.inspect_organisation_id
  WHERE a.id=_audit_id AND a.status IN ('in_progress','changes_requested')
   AND io.status='active' AND e.status='active'
 );
$function$;
REVOKE ALL ON FUNCTION private.inspect_can_edit_audit_results(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.inspect_can_edit_audit_results(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION private.inspect_guard_audit_result()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog
AS $function$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501'; END IF;
 IF TG_OP='INSERT' THEN
  IF NOT private.inspect_can_edit_audit_results(NEW.audit_id) THEN RAISE EXCEPTION 'A auditoria não está editável por este auditor' USING ERRCODE='42501'; END IF;
  NEW.created_by:=auth.uid(); NEW.updated_by:=auth.uid(); RETURN NEW;
 END IF;
 IF NEW.id IS DISTINCT FROM OLD.id OR NEW.inspect_organisation_id IS DISTINCT FROM OLD.inspect_organisation_id
  OR NEW.audit_id IS DISTINCT FROM OLD.audit_id OR NEW.template_version_id IS DISTINCT FROM OLD.template_version_id
  OR NEW.criterion_id IS DISTINCT FROM OLD.criterion_id OR NEW.created_at IS DISTINCT FROM OLD.created_at
  OR NEW.created_by IS DISTINCT FROM OLD.created_by THEN
  RAISE EXCEPTION 'A identidade do resultado é imutável' USING ERRCODE='check_violation';
 END IF;
 IF NOT private.inspect_can_edit_audit_results(OLD.audit_id) THEN RAISE EXCEPTION 'A auditoria não está editável por este auditor' USING ERRCODE='42501'; END IF;
 NEW.updated_at:=clock_timestamp(); NEW.updated_by:=auth.uid(); RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_guard_audit_result() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER inspect_audit_results_guard BEFORE INSERT OR UPDATE ON public.inspect_audit_results
 FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_audit_result();

CREATE OR REPLACE FUNCTION private.inspect_record_audit_result_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501'; END IF;
 IF TG_OP='UPDATE'
   AND NEW.result_status IS NOT DISTINCT FROM OLD.result_status
   AND NEW.observation IS NOT DISTINCT FROM OLD.observation
   AND NEW.justification IS NOT DISTINCT FROM OLD.justification THEN
   RETURN NEW;
 END IF;
 INSERT INTO public.inspect_audit_result_events(inspect_organisation_id,audit_id,result_id,event_type,
  from_status,to_status,from_observation,to_observation,from_justification,to_justification,actor_id)
 VALUES(NEW.inspect_organisation_id,NEW.audit_id,NEW.id,CASE WHEN TG_OP='INSERT' THEN 'created' ELSE 'updated' END,
  CASE WHEN TG_OP='INSERT' THEN NULL ELSE OLD.result_status END,NEW.result_status,
  CASE WHEN TG_OP='INSERT' THEN NULL ELSE OLD.observation END,NEW.observation,
  CASE WHEN TG_OP='INSERT' THEN NULL ELSE OLD.justification END,NEW.justification,auth.uid());
 RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_record_audit_result_event() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER inspect_audit_results_event AFTER INSERT OR UPDATE ON public.inspect_audit_results
 FOR EACH ROW EXECUTE FUNCTION private.inspect_record_audit_result_event();

CREATE OR REPLACE FUNCTION private.inspect_guard_audit_result_event()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog
AS $function$
BEGIN RAISE EXCEPTION 'O histórico dos resultados é imutável' USING ERRCODE='check_violation'; END;
$function$;
REVOKE ALL ON FUNCTION private.inspect_guard_audit_result_event() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER inspect_audit_result_events_immutable BEFORE UPDATE OR DELETE ON public.inspect_audit_result_events
 FOR EACH ROW EXECUTE FUNCTION private.inspect_guard_audit_result_event();

ALTER TABLE public.inspect_audit_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspect_audit_result_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.inspect_audit_results,public.inspect_audit_result_events FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.inspect_audit_results,public.inspect_audit_result_events TO authenticated;
GRANT INSERT(inspect_organisation_id,audit_id,template_version_id,criterion_id,result_status,observation,justification)
 ON public.inspect_audit_results TO authenticated;
GRANT UPDATE(result_status,observation,justification) ON public.inspect_audit_results TO authenticated;
CREATE POLICY inspect_audit_results_select_assigned ON public.inspect_audit_results FOR SELECT TO authenticated
 USING(private.inspect_has_active_audit_assignment(audit_id,ARRAY['auditor','reviewer','observer']));
CREATE POLICY inspect_audit_results_insert_auditor ON public.inspect_audit_results FOR INSERT TO authenticated
 WITH CHECK(private.inspect_can_edit_audit_results(audit_id));
CREATE POLICY inspect_audit_results_update_auditor ON public.inspect_audit_results FOR UPDATE TO authenticated
 USING(private.inspect_can_edit_audit_results(audit_id)) WITH CHECK(private.inspect_can_edit_audit_results(audit_id));
CREATE POLICY inspect_audit_result_events_select_assigned ON public.inspect_audit_result_events FOR SELECT TO authenticated
 USING(private.inspect_has_active_audit_assignment(audit_id,ARRAY['auditor','reviewer','observer']));
COMMENT ON TABLE public.inspect_audit_results IS 'Resultado actual por critério da versão exacta aplicada à auditoria; não aplicável/não verificado exigem justificação.';
COMMENT ON TABLE public.inspect_audit_result_events IS 'Histórico append-only das alterações aos resultados, com actor e instante do servidor.';

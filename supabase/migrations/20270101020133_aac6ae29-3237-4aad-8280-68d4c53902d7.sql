-- Selected security fix: factual_record_integrity_v1
-- Preserve historical rows; enforce integrity for subsequent writes.
CREATE OR REPLACE FUNCTION public.fkt_pin_fact_registration_time()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN NEW.created_at := statement_timestamp();
  ELSE NEW.created_at := OLD.created_at;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.fkt_pin_fact_registration_time() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER fkt_pin_fact_registration_time BEFORE INSERT OR UPDATE ON public.factos
FOR EACH ROW EXECUTE FUNCTION public.fkt_pin_fact_registration_time();

CREATE OR REPLACE FUNCTION public.fkt_validate_application_parents()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF (NEW.issue_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.issues WHERE id = NEW.issue_id AND dossier_id = NEW.dossier_id
  )) OR (NEW.rule_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.rules WHERE id = NEW.rule_id AND dossier_id = NEW.dossier_id
  )) THEN
    RAISE EXCEPTION 'As referências devem pertencer ao mesmo dossier' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.dossier_id IS DISTINCT FROM OLD.dossier_id AND EXISTS (
    SELECT 1 FROM public.application_factos af JOIN public.factos f ON f.id = af.facto_id
    WHERE af.application_id = OLD.id AND f.dossier_id IS DISTINCT FROM NEW.dossier_id
  ) THEN
    RAISE EXCEPTION 'As referências devem pertencer ao mesmo dossier' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.fkt_validate_application_parents() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER fkt_validate_application_parents BEFORE INSERT OR UPDATE ON public.applications
FOR EACH ROW EXECUTE FUNCTION public.fkt_validate_application_parents();

CREATE OR REPLACE FUNCTION public.fkt_validate_application_fact_parent()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.applications a JOIN public.factos f ON f.dossier_id = a.dossier_id
    WHERE a.id = NEW.application_id AND f.id = NEW.facto_id
  ) THEN
    RAISE EXCEPTION 'O facto deve pertencer ao mesmo dossier da aplicação' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.fkt_validate_application_fact_parent() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER fkt_validate_application_fact_parent BEFORE INSERT OR UPDATE ON public.application_factos
FOR EACH ROW EXECUTE FUNCTION public.fkt_validate_application_fact_parent();

-- Restrictive ownership checks cannot be bypassed by another permissive policy.
CREATE POLICY fkt_application_owner_integrity ON public.applications AS RESTRICTIVE
FOR ALL TO authenticated
USING (dossier_id IN (SELECT d.id FROM public.dossiers d WHERE d.user_id = auth.uid()))
WITH CHECK (dossier_id IN (SELECT d.id FROM public.dossiers d WHERE d.user_id = auth.uid()));
CREATE POLICY fkt_application_fact_owner_integrity ON public.application_factos AS RESTRICTIVE
FOR ALL TO authenticated
USING (application_id IN (SELECT a.id FROM public.applications a JOIN public.dossiers d ON d.id = a.dossier_id WHERE d.user_id = auth.uid()))
WITH CHECK (application_id IN (SELECT a.id FROM public.applications a JOIN public.dossiers d ON d.id = a.dossier_id WHERE d.user_id = auth.uid()));
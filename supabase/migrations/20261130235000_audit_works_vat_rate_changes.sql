-- Immutable audit trail and lifecycle guards for FKT Works VAT rates.
CREATE TABLE public.obras_taxas_iva_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  taxa_id uuid NOT NULL REFERENCES public.obras_taxas_iva(id) ON DELETE RESTRICT,
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email text NOT NULL,
  action text NOT NULL CHECK (action IN ('created', 'activated', 'deactivated')),
  previous_data jsonb,
  new_data jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT obras_taxas_iva_audit_payload_check CHECK (
    (action = 'created' AND previous_data IS NULL AND new_data IS NOT NULL)
    OR (action = 'activated' AND previous_data IS NOT NULL AND new_data IS NOT NULL)
    OR (action = 'deactivated' AND previous_data IS NOT NULL AND new_data IS NOT NULL)
  )
);

CREATE INDEX obras_taxas_iva_audit_created_at_idx
  ON public.obras_taxas_iva_audit (created_at DESC);
CREATE INDEX obras_taxas_iva_audit_taxa_id_idx
  ON public.obras_taxas_iva_audit (taxa_id, created_at DESC);

ALTER TABLE public.obras_taxas_iva_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.obras_taxas_iva_audit FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.obras_taxas_iva_audit TO authenticated;

CREATE POLICY obras_taxas_iva_audit_global_admin_read
  ON public.obras_taxas_iva_audit
  FOR SELECT TO authenticated
  USING (private.is_fkt_global_admin());

CREATE OR REPLACE FUNCTION private.guard_obras_taxas_iva_history()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'As taxas de IVA não podem ser eliminadas; desactive o registo.'
      USING ERRCODE = '55000';
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.pais IS DISTINCT FROM OLD.pais
     OR NEW.regiao IS DISTINCT FROM OLD.regiao
     OR NEW.codigo IS DISTINCT FROM OLD.codigo
     OR NEW.designacao IS DISTINCT FROM OLD.designacao
     OR NEW.taxa IS DISTINCT FROM OLD.taxa
     OR NEW.vigente_desde IS DISTINCT FROM OLD.vigente_desde
     OR NEW.vigente_ate IS DISTINCT FROM OLD.vigente_ate
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Os dados fiscais de uma taxa são imutáveis; desactive o registo e crie outro.'
      USING ERRCODE = '55000';
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.audit_obras_taxas_iva_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_actor_email text;
  v_action text;
BEGIN
  SELECT lower(u.email)::text
    INTO v_actor_email
  FROM auth.users u
  WHERE u.id = v_actor;

  IF v_actor_email IS NULL THEN
    v_actor_email := CASE WHEN v_actor IS NULL THEN 'service_role' ELSE v_actor::text END;
  END IF;

  IF TG_OP = 'INSERT' THEN
    v_action := 'created';
    INSERT INTO public.obras_taxas_iva_audit
      (taxa_id, actor_user_id, actor_email, action, previous_data, new_data)
    VALUES
      (NEW.id, v_actor, v_actor_email, v_action, NULL, to_jsonb(NEW));
    RETURN NEW;
  END IF;

  v_action := CASE WHEN NEW.activa THEN 'activated' ELSE 'deactivated' END;
  IF NEW.activa IS DISTINCT FROM OLD.activa THEN
    INSERT INTO public.obras_taxas_iva_audit
      (taxa_id, actor_user_id, actor_email, action, previous_data, new_data)
    VALUES
      (NEW.id, v_actor, v_actor_email, v_action, to_jsonb(OLD), to_jsonb(NEW));
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.guard_obras_taxas_iva_history() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.audit_obras_taxas_iva_change() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER obras_taxas_iva_guard_history
  BEFORE UPDATE OR DELETE ON public.obras_taxas_iva
  FOR EACH ROW EXECUTE FUNCTION private.guard_obras_taxas_iva_history();

CREATE TRIGGER obras_taxas_iva_audit_changes
  AFTER INSERT OR UPDATE ON public.obras_taxas_iva
  FOR EACH ROW EXECUTE FUNCTION private.audit_obras_taxas_iva_change();

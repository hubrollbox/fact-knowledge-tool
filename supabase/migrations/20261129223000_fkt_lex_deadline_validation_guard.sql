-- Keep deadline validation metadata tied to the authenticated reviewer.
CREATE OR REPLACE FUNCTION public.fkt_lex_guard_deadline_validation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.estado_validacao = 'confirmado' THEN
    IF auth.uid() IS NULL THEN
      RAISE EXCEPTION 'A confirmação do prazo exige um utilizador autenticado';
    END IF;
    IF TG_OP = 'INSERT' THEN
      NEW.validado_por := auth.uid();
      NEW.validado_em := now();
    ELSIF OLD.estado_validacao IS DISTINCT FROM 'confirmado' THEN
      NEW.validado_por := auth.uid();
      NEW.validado_em := now();
    ELSIF NEW.validado_por IS DISTINCT FROM OLD.validado_por
       OR NEW.validado_em IS DISTINCT FROM OLD.validado_em THEN
      RAISE EXCEPTION 'Os dados de auditoria da confirmação não podem ser alterados';
    END IF;
  ELSIF NEW.validado_por IS NOT NULL OR NEW.validado_em IS NOT NULL THEN
    NEW.validado_por := NULL;
    NEW.validado_em := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS fkt_lex_guard_deadline_validation ON public.juridico_prazos;
CREATE TRIGGER fkt_lex_guard_deadline_validation
BEFORE INSERT OR UPDATE ON public.juridico_prazos
FOR EACH ROW EXECUTE FUNCTION public.fkt_lex_guard_deadline_validation();

REVOKE ALL ON FUNCTION public.fkt_lex_guard_deadline_validation() FROM PUBLIC, anon, authenticated;

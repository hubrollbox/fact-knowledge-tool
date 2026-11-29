-- Correctly handle INSERT/UPDATE trigger transition checks for deadline validation.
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
REVOKE ALL ON FUNCTION public.fkt_lex_guard_deadline_validation() FROM PUBLIC, anon, authenticated;

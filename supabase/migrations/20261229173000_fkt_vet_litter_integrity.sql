-- FKT Vet: enforce litter invariants at the database boundary.
BEGIN;

-- NOT VALID preserves legacy rows while enforcing every new insert/update.
ALTER TABLE public.canil_ninhadas
  ADD CONSTRAINT canil_ninhadas_birth_not_before_cover_check
    CHECK (data_cobertura IS NULL OR data_parto IS NULL OR data_parto >= data_cobertura) NOT VALID,
  ADD CONSTRAINT canil_ninhadas_puppy_count_nonnegative_check
    CHECK (numero_cachorros IS NULL OR numero_cachorros >= 0) NOT VALID,
  ADD CONSTRAINT canil_ninhadas_survivor_count_nonnegative_check
    CHECK (numero_sobreviventes IS NULL OR numero_sobreviventes >= 0) NOT VALID,
  ADD CONSTRAINT canil_ninhadas_survivors_not_above_total_check
    CHECK (
      numero_sobreviventes IS NULL
      OR numero_cachorros IS NULL
      OR numero_sobreviventes <= numero_cachorros
    ) NOT VALID;

ALTER TABLE public.canil_cachorros
  ADD CONSTRAINT canil_cachorros_sale_price_nonnegative_check
    CHECK (preco_venda IS NULL OR preco_venda >= 0) NOT VALID;

CREATE OR REPLACE FUNCTION public.canil_validate_litter_parents()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  _mother_sex text;
  _mother_workspace uuid;
  _father_sex text;
  _father_workspace uuid;
BEGIN
  IF NEW.mae_id IS NOT NULL AND NEW.mae_id = NEW.pai_id THEN
    RAISE EXCEPTION 'A mãe e o pai têm de ser animais diferentes'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.mae_id IS NOT NULL THEN
    SELECT sexo, workspace_id
      INTO _mother_sex, _mother_workspace
      FROM public.canil_animais
     WHERE id = NEW.mae_id;

    IF NOT FOUND OR _mother_workspace IS DISTINCT FROM NEW.workspace_id OR _mother_sex IS DISTINCT FROM 'femea' THEN
      RAISE EXCEPTION 'A mãe tem de ser uma fêmea existente no mesmo espaço de trabalho'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  IF NEW.pai_id IS NOT NULL THEN
    SELECT sexo, workspace_id
      INTO _father_sex, _father_workspace
      FROM public.canil_animais
     WHERE id = NEW.pai_id;

    IF NOT FOUND OR _father_workspace IS DISTINCT FROM NEW.workspace_id OR _father_sex IS DISTINCT FROM 'macho' THEN
      RAISE EXCEPTION 'O pai tem de ser um macho existente no mesmo espaço de trabalho'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.canil_validate_litter_parents() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS canil_ninhadas_validate_parents ON public.canil_ninhadas;
CREATE TRIGGER canil_ninhadas_validate_parents
  BEFORE INSERT OR UPDATE OF workspace_id, mae_id, pai_id
  ON public.canil_ninhadas
  FOR EACH ROW
  EXECUTE FUNCTION public.canil_validate_litter_parents();

COMMIT;

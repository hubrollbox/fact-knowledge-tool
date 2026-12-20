-- Public Core FAQ: state the free offer without exposing internal reactivation controls.
-- Preserve reviewed_at: this content correction is not a functional review.
BEGIN;

DO $$
DECLARE
  _updated integer;
BEGIN
  UPDATE public.fkt_support_faq
  SET answer = 'O FKT Core é gratuito. Não existe um prazo de utilização anunciado nem uma subscrição própria do Core. A plataforma pode aplicar procedimentos administrativos internos de gestão da conta, que não alteram a natureza gratuita do Core. Quaisquer condições comerciais relativas a módulos especializados serão apresentadas antes da respectiva contratação.'
  WHERE module = 'core'
    AND question = 'Durante quanto tempo posso utilizar o FKT Core gratuitamente?';

  GET DIAGNOSTICS _updated = ROW_COUNT;
  IF _updated <> 1 THEN
    RAISE EXCEPTION 'Expected to update exactly one published Core free-offer FAQ; updated %', _updated;
  END IF;
END;
$$;

COMMIT;

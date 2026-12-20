-- Public Core FAQ: state the free offer directly without implying a time-limited trial.
-- Preserve reviewed_at: this content correction is not a new functional review.
BEGIN;

DO $$
DECLARE
  _updated integer;
BEGIN
  UPDATE public.fkt_support_faq
  SET question = 'O FKT Core é gratuito?',
      answer = 'Sim. O FKT Core é gratuito e não tem uma subscrição própria nem um prazo de utilização anunciado. Os módulos especializados são contratados separadamente; as respectivas condições são apresentadas antes de qualquer contratação.'
  WHERE module = 'core'
    AND question = 'Durante quanto tempo posso utilizar o FKT Core gratuitamente?';

  GET DIAGNOSTICS _updated = ROW_COUNT;
  IF _updated <> 1 THEN
    RAISE EXCEPTION 'Expected to update exactly one Core free-offer FAQ; updated %', _updated;
  END IF;
END;
$$;

COMMIT;

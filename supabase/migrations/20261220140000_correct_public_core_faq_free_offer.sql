-- Public Core FAQ: state the free offer directly without implying a time-limited trial.
-- Reconcile both the legacy question and the newer canonical question.
BEGIN;

DO $$
DECLARE
  _updated integer;
BEGIN
  UPDATE public.fkt_support_faq
  SET question = 'O FKT Core é gratuito?',
      answer = 'Sim. O FKT Core é gratuito e não tem uma subscrição própria nem um prazo de utilização anunciado. Os módulos especializados são contratados separadamente; as respectivas condições são apresentadas antes de qualquer contratação.',
      reviewed_at = now()
  WHERE module = 'core'
    AND is_published
    AND question IN (
      'Durante quanto tempo posso utilizar o FKT Core gratuitamente?',
      'O FKT Core é gratuito?'
    );

  GET DIAGNOSTICS _updated = ROW_COUNT;
  IF _updated <> 1 THEN
    RAISE EXCEPTION 'Expected to reconcile exactly one published Core free-offer FAQ; updated %', _updated;
  END IF;
END;
$$;

COMMIT;

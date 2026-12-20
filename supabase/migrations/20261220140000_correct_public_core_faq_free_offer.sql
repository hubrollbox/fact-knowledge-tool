-- Public Core FAQ: state the free offer without exposing internal reactivation controls.
-- Preserve reviewed_at: this content correction is not a functional review.
BEGIN;

UPDATE public.fkt_support_faq
SET answer = 'O FKT Core é gratuito. Não existe um prazo de utilização anunciado nem uma subscrição própria do Core. A plataforma pode aplicar procedimentos administrativos internos de gestão da conta, que não alteram a natureza gratuita do Core. Quaisquer condições comerciais relativas a módulos especializados serão apresentadas antes da respectiva contratação.'
WHERE id = 'a705f23b-37f7-4ed5-bcf8-f759511fb557'
  AND module = 'core'
  AND question = 'Durante quanto tempo posso utilizar o FKT Core gratuitamente?';

COMMIT;

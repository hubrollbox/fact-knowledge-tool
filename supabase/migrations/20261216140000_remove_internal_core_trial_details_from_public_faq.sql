-- Keep internal Core trial duration and administrative continuity rules out of the public FAQ.
-- The public answer directs users to the applicable Terms and Conditions.
BEGIN;

UPDATE public.fkt_support_faq
SET answer = 'O FKT Core é gratuito. As condições de acesso e continuidade encontram-se nos Termos e Condições aplicáveis. Consulte essa informação antes de iniciar a utilização.',
    reviewed_at = NULL
WHERE module = 'core'
  AND question = 'Durante quanto tempo posso utilizar o FKT Core gratuitamente?'
  AND is_published;

COMMIT;

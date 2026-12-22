-- Record the editorial review of the published Works diary navigation FAQ.
BEGIN;

UPDATE public.fkt_support_faq
SET reviewed_at = now(),
    updated_at = now()
WHERE module = 'works'
  AND question = 'Onde encontro o Diário de uma obra?'
  AND is_published = true;

COMMIT;

-- Record the editorial review of the published FKT Inspect availability FAQ.
-- The answer remains deliberately limited to general availability and does not
-- imply that the module is commercially available or ready for a pilot.
BEGIN;

UPDATE public.fkt_support_faq
SET reviewed_at = now(),
    updated_at = now()
WHERE module = 'inspect'
  AND question = 'O FKT Inspect já pode ser utilizado?'
  AND is_published = true;

COMMIT;

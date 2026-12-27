BEGIN;

-- Keep the public revenue FAQ title in the approved Portuguese nomenclature.
UPDATE public.fkt_support_faq
SET question = 'Como são registadas as receitas dos contratos Frotas?',
    updated_at = now()
WHERE module = 'fleet'
  AND question = 'Como são registadas as receitas dos contratos Fleet?';

COMMIT;

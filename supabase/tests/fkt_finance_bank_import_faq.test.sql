BEGIN;
SELECT plan(7);

SELECT is(
  (SELECT module FROM public.fkt_support_faq WHERE question = 'O Finance importa extractos bancários ou liga-se directamente ao banco?' AND category = 'Finanças' LIMIT 1),
  'core',
  'Finance bank import FAQ remains in Core'
);

SELECT ok(
  (SELECT is_published FROM public.fkt_support_faq WHERE question = 'O Finance importa extractos bancários ou liga-se directamente ao banco?' AND category = 'Finanças' LIMIT 1),
  'Finance bank import FAQ remains published'
);

SELECT ok(
  (SELECT answer ILIKE '%ficheiros CSV%' FROM public.fkt_support_faq WHERE question = 'O Finance importa extractos bancários ou liga-se directamente ao banco?' AND category = 'Finanças' LIMIT 1),
  'FAQ describes the implemented CSV import'
);

SELECT ok(
  (SELECT answer ILIKE '%10 MB%' AND answer ILIKE '%1000 linhas%' FROM public.fkt_support_faq WHERE question = 'O Finance importa extractos bancários ou liga-se directamente ao banco?' AND category = 'Finanças' LIMIT 1),
  'FAQ states the implemented file and row limits'
);

SELECT ok(
  (SELECT answer ILIKE '%confirmação humana%' FROM public.fkt_support_faq WHERE question = 'O Finance importa extractos bancários ou liga-se directamente ao banco?' AND category = 'Finanças' LIMIT 1),
  'FAQ states reconciliation requires human confirmation'
);

SELECT ok(
  (SELECT answer ILIKE '%Não existe ligação bancária directa%' FROM public.fkt_support_faq WHERE question = 'O Finance importa extractos bancários ou liga-se directamente ao banco?' AND category = 'Finanças' LIMIT 1),
  'FAQ does not imply a direct bank connection'
);

SELECT ok(
  (SELECT reviewed_at IS NOT NULL FROM public.fkt_support_faq WHERE question = 'O Finance importa extractos bancários ou liga-se directamente ao banco?' AND category = 'Finanças' LIMIT 1),
  'FAQ has a review timestamp'
);

SELECT * FROM finish();
ROLLBACK;

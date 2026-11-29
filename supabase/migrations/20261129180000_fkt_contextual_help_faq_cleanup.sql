-- Keep the help centre focused on usable guidance.
-- Planned Inspect workflows are not user instructions until implemented and released.
UPDATE public.fkt_support_faq
SET is_published = false
WHERE module = 'core'
  AND question = 'Posso consultar as FAQ sem iniciar sessão?';

UPDATE public.fkt_support_faq
SET is_published = false
WHERE module = 'inspect'
  AND question IN (
    'Como são definidos os limites de temperatura?',
    'O FKT Inspect vai incluir registos de limpeza e higienização?',
    'Vai ser possível registar a receção de mercadorias e os lotes?',
    'O módulo vai acompanhar validades e produtos preparados?',
    'Como serão acompanhados os desvios e as ações corretivas?'
  );

-- Correct obvious sentence-start capitalization in published user guidance.
UPDATE public.fkt_support_faq
SET answer = replace(answer, ' selecione ', ' Selecione '),
    reviewed_at = now()
WHERE is_published = true
  AND answer LIKE '% selecione %';

-- Verify Works action-creation FAQ has one public canonical answer.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(4);

SELECT ok(
  (SELECT is_published
   FROM public.fkt_support_faq
   WHERE module = 'works'
     AND question = 'Como crio uma ação para acompanhar um problema?'),
  'canonical Works action FAQ remains public'
);

SELECT ok(
  (SELECT answer ILIKE '%responsável%'
       AND answer ILIKE '%prazo%'
       AND answer ILIKE '%prioridade%'
       AND answer ILIKE '%visita de origem%'
       AND answer ILIKE '%ocorrência%'
       AND answer ILIKE '%permissão de escrita%'
   FROM public.fkt_support_faq
   WHERE module = 'works'
     AND question = 'Como crio uma ação para acompanhar um problema?'),
  'canonical answer covers all implemented creation fields and permission'
);

SELECT ok(
  NOT (SELECT is_published
   FROM public.fkt_support_faq
   WHERE module = 'works'
     AND question = 'Como crio uma acção para acompanhar um problema?'),
  'legacy duplicate is retained but unpublished'
);

SELECT ok(
  (SELECT count(*) = 1
   FROM public.fkt_support_faq
   WHERE module = 'works' AND is_published
     AND question IN (
       'Como crio uma ação para acompanhar um problema?',
       'Como crio uma acção para acompanhar um problema?'
     )),
  'only one public Works action-creation FAQ remains'
);

SELECT * FROM finish();
ROLLBACK;

-- Verify the public FKT Jurídico FAQ describes invitation-only evaluation
-- without implying that approval grants operational access.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(4);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'lex'
      AND is_published
      AND question = 'O FKT Jurídico já pode ser utilizado?'
      AND answer ILIKE '%avaliação exclusivamente por convite%'
      AND answer ILIKE '%não concede acesso automaticamente%'
  ),
  'Lex is invitation-only and evaluation approval grants no access'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'lex'
      AND is_published
      AND question = 'O que inclui o FKT Jurídico?'
      AND answer ILIKE '%âmbito previsto%'
      AND answer ILIKE '%avaliação exclusivamente por convite%'
      AND answer ILIKE '%não está disponível para utilização operacional%'
  ),
  'public Lex scope is descriptive and explicitly remains blocked'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'lex'
      AND is_published
      AND question = 'Como funciona a verificação de potenciais conflitos no FKT Jurídico?'
      AND answer ILIKE '%mesmo workspace%'
      AND answer ILIKE '%apreciação humana%'
      AND answer NOT ILIKE '%decide automaticamente%'
      AND answer ILIKE '%não concede acesso operacional%'
  ),
  'public conflict-screening answer is workspace-scoped and human-reviewed'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'lex'
      AND is_published
      AND question NOT IN (
        'O FKT Jurídico já pode ser utilizado?',
        'Que âmbito está previsto no FKT Jurídico?',
        'O FKT Jurídico presta aconselhamento jurídico?',
        'O que inclui o FKT Jurídico?',
        'Como funciona a verificação de potenciais conflitos no FKT Jurídico?'
      )
  ),
  'no legacy operational Lex FAQ remain public outside the approved descriptive set'
);

SELECT * FROM finish();
ROLLBACK;

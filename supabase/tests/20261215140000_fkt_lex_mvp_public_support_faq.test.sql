-- Verify the public FKT Lex FAQ describes controlled workspace pilot access
-- without presenting unvalidated operational workflows as generally available.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(4);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'lex'
      AND is_published
      AND question = 'O FKT Lex já pode ser utilizado?'
      AND answer ILIKE '%activação de piloto por workspace%'
      AND answer ILIKE '%Administrador Global%'
  ),
  'Lex is eligible for controlled workspace pilot activation'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'lex'
      AND is_published
      AND question = 'O que inclui o MVP do FKT Lex?'
      AND answer ILIKE '%cadastro reutilizável%'
      AND answer ILIKE '%FIRAC%'
      AND answer ILIKE '%cronologia%'
      AND answer ILIKE '%activação por workspace%'
  ),
  'public Lex MVP scope includes the new capabilities and workspace activation boundary'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'lex'
      AND is_published
      AND question = 'Como funciona a verificação de potenciais conflitos no FKT Lex?'
      AND answer ILIKE '%mesmo workspace%'
      AND answer ILIKE '%apreciação humana%'
      AND answer NOT ILIKE '%decide automaticamente%'
      AND answer ILIKE '%activação por workspace%'
  ),
  'public conflict-screening answer is workspace-scoped and human-reviewed'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'lex'
      AND is_published
      AND question NOT IN (
        'O FKT Lex já pode ser utilizado?',
        'Que âmbito está previsto no FKT Lex?',
        'O FKT Lex presta aconselhamento jurídico?',
        'O que inclui o MVP do FKT Lex?',
        'Como funciona a verificação de potenciais conflitos no FKT Lex?'
      )
  ),
  'no legacy operational Lex FAQ remain public outside the approved descriptive set'
);

SELECT * FROM finish();
ROLLBACK;

-- Verify the public FKT Lex FAQ describes the MVP without exposing
-- operational instructions before the module is available.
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
      AND answer ILIKE '%acesso%ainda não está aberto%'
  ),
  'Lex availability remains explicitly closed'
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
      AND answer ILIKE '%acesso%ainda não está aberto%'
  ),
  'public Lex MVP scope includes the new capabilities without implying availability'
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
  'no operational Lex FAQ remain public before release'
);

SELECT * FROM finish();
ROLLBACK;

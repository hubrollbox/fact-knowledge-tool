-- Verify module availability FAQ consolidation and Lex wording correction.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(7);

SELECT ok(
  NOT (SELECT is_published FROM public.fkt_support_faq
       WHERE module='inspect' AND question='O FKT Inspect já está disponível?'),
  'legacy Inspect availability FAQ is unpublished'
);

SELECT ok(
  (SELECT is_published FROM public.fkt_support_faq
   WHERE module='inspect' AND question='O FKT Inspect já pode ser utilizado?'),
  'canonical Inspect availability FAQ remains public'
);

SELECT ok(
  NOT (SELECT is_published FROM public.fkt_support_faq
       WHERE module='lex' AND question='O FKT Jurídico já está disponível?'),
  'legacy Lex availability FAQ is unpublished'
);

SELECT ok(
  (SELECT is_published FROM public.fkt_support_faq
   WHERE module='lex' AND question='O FKT Jurídico já pode ser utilizado?'),
  'canonical Lex availability FAQ remains public'
);

SELECT ok(
  NOT (SELECT is_published FROM public.fkt_support_faq
       WHERE module='vet' AND question='O FKT Vet já está disponível?'),
  'legacy Vet availability FAQ is unpublished'
);

SELECT ok(
  (SELECT is_published FROM public.fkt_support_faq
   WHERE module='vet' AND question='O FKT Vet já pode ser utilizado?'),
  'canonical Vet availability FAQ remains public'
);

SELECT ok(
  (SELECT answer ILIKE '%factual%'
       AND answer NOT ILIKE '%fatual%'
   FROM public.fkt_support_faq
   WHERE module='lex' AND question='O FKT Jurídico presta aconselhamento jurídico?'),
  'Lex public answer uses correct Portuguese wording'
);

SELECT * FROM finish();
ROLLBACK;

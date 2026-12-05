-- Verify Works measurement/execution FAQ matches the installed production workflow.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(4);

SELECT ok(
  (SELECT answer NOT ILIKE '%só devem ser utilizadas quando estiverem disponíveis%'
          AND answer ILIKE '%facturação, certificação ou pagamento%'
   FROM public.fkt_support_faq
   WHERE module='works'
     AND question='Uma execução reportada equivale a uma medição aprovada ou a pagamento?'),
  'published FAQ explains non-equivalence without obsolete availability caveat'
);

SELECT ok(
  (SELECT answer ILIKE '%apenas o seu registo enquanto estiver em rascunho%'
          AND answer ILIKE '%permissão de escrita%'
          AND answer ILIKE '%dados anteriores e os novos%'
          AND answer NOT ILIKE '%depende da aplicação da migração%'
   FROM public.fkt_support_faq
   WHERE module='works'
     AND question='Posso editar uma medição ou execução depois de a guardar?'),
  'draft FAQ documents owner-only draft editing and history without obsolete migration caveat'
);

SELECT ok(
  (SELECT is_published
   FROM public.fkt_support_faq
   WHERE module='works'
     AND question='Uma execução reportada equivale a uma medição aprovada ou a pagamento?'),
  'existing published FAQ remains published'
);

SELECT ok(
  NOT (SELECT is_published
       FROM public.fkt_support_faq
       WHERE module='works'
         AND question='Posso editar uma medição ou execução depois de a guardar?'),
  'editing FAQ remains a draft pending editorial review'
);

SELECT * FROM finish();
ROLLBACK;

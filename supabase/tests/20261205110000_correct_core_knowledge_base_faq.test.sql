-- Verify the public Core FAQ describes the current knowledge-base interface.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(4);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core' AND is_published
      AND question = 'Como encontro uma resposta na Base de Conhecimento?'
      AND answer ILIKE '%filtro «Filtrar por módulo»%'
      AND answer ILIKE '%não são apresentados por defeito%'
  ),
  'Core search FAQ describes search and module selector, not module cards'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core' AND is_published
      AND question = 'Como filtro as perguntas por módulo ou categoria?'
      AND answer ILIKE '%filtro «Filtrar por módulo»%'
      AND answer ILIKE '%assuntos apresentados%'
      AND answer ILIKE '%Ver toda a base%'
  ),
  'Core filtering FAQ matches module and category controls'
);

SELECT ok(
  (SELECT reviewed_at IS NOT DISTINCT FROM timestamp with time zone '2026-12-01 09:24:59.258569+00'
   FROM public.fkt_support_faq
   WHERE module = 'core'
     AND question = 'Como encontro uma resposta na Base de Conhecimento?'),
  'search FAQ review timestamp is preserved'
);

SELECT ok(
  (SELECT reviewed_at IS NOT DISTINCT FROM timestamp with time zone '2026-12-01 09:24:59.258569+00'
   FROM public.fkt_support_faq
   WHERE module = 'core'
     AND question = 'Como filtro as perguntas por módulo ou categoria?'),
  'filter FAQ review timestamp is preserved'
);

SELECT * FROM finish();
ROLLBACK;

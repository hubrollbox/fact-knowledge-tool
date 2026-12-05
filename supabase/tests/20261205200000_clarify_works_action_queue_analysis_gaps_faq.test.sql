-- Verify the Works action-queue FAQ describes all analysis-gap conditions.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(3);

SELECT is(
  (SELECT count(*)::integer FROM public.fkt_support_faq
   WHERE module='works' AND question='Como acompanho as acções pendentes da equipa?'),
  1,
  'exactly one canonical Works action queue FAQ exists'
);

SELECT ok(
  (SELECT answer ILIKE '%ocorrências com lacunas de análise%'
          AND answer ILIKE '%sem registo de análise, sem conclusão ou sem recomendação%'
          AND answer ILIKE '%três dias seguintes%'
   FROM public.fkt_support_faq
   WHERE module='works' AND question='Como acompanho as acções pendentes da equipa?'),
  'FAQ accurately describes action queue indicators and three-day deadline window'
);

SELECT ok(
  (SELECT is_published FROM public.fkt_support_faq
   WHERE module='works' AND question='Como acompanho as acções pendentes da equipa?'),
  'existing public FAQ remains published'
);

SELECT * FROM finish();
ROLLBACK;

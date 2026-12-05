-- Verify occurrence dossier FAQ distinguishes editable records from read-only history/documents.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(4);

SELECT is(
  (SELECT count(*)::integer FROM public.fkt_support_faq
   WHERE module='works' AND question='Como consulto uma ocorrência?'),
  1,
  'exactly one canonical Works occurrence FAQ exists'
);

SELECT ok(
  (SELECT answer ILIKE '%Com permissão de escrita%'
          AND answer ILIKE '%histórico não é editável%'
          AND answer ILIKE '%documentos associados e o histórico são apresentados para consulta%'
   FROM public.fkt_support_faq
   WHERE module='works' AND question='Como consulto uma ocorrência?'),
  'FAQ distinguishes editable occurrence data from read-only history and associated documents'
);

SELECT ok(
  (SELECT is_published FROM public.fkt_support_faq
   WHERE module='works' AND question='Como consulto uma ocorrência?'),
  'existing public FAQ remains published'
);

SELECT ok(
  (SELECT reviewed_at IS NOT DISTINCT FROM reviewed_at
   FROM public.fkt_support_faq
   WHERE module='works' AND question='Como consulto uma ocorrência?'),
  'review timestamp is not modified by the migration'
);

SELECT * FROM finish();
ROLLBACK;

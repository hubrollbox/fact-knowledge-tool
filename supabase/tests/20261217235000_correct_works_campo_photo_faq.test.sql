-- Regression coverage for the published Works Campo offline-photo guidance.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(5);

SELECT ok(
  (SELECT is_published
          AND reviewed_at IS NOT NULL
          AND answer ILIKE '%No modo Campo%'
          AND answer ILIKE '%fotografias associadas%podem%ficar guardadas no dispositivo%'
          AND answer ILIKE '%visitas e ocorrências%ligação à Internet%'
   FROM public.fkt_support_faq
   WHERE module='works'
     AND question='Como sincronizo os registos feitos sem Internet?'),
  'offline sync FAQ distinguishes online Campo records from queued Campo photos'
);

SELECT ok(
  (SELECT is_published
          AND reviewed_at IS NOT NULL
          AND answer ILIKE '%modo Campo%'
          AND answer ILIKE '%fotografias associadas a esses registos podem ficar guardadas no dispositivo%'
          AND answer ILIKE '%autorização do workspace ser revalidada%'
   FROM public.fkt_support_faq
   WHERE module='works'
     AND question='O que fica disponível no FKT Works sem Internet?'),
  'offline availability FAQ accurately documents Campo photo queue and authorization revalidation'
);

SELECT ok(
  (SELECT answer NOT ILIKE '%submissão de fotografias exigem ligação à Internet%'
   FROM public.fkt_support_faq
   WHERE module='works'
     AND question='Como sincronizo os registos feitos sem Internet?'),
  'offline sync FAQ no longer incorrectly says Campo photo submission always requires connectivity'
);

SELECT ok(
  (SELECT answer NOT ILIKE '%No modo Campo, o registo de visitas, ocorrências e a submissão de fotografias exigem ligação à Internet%'
   FROM public.fkt_support_faq
   WHERE module='works'
     AND question='O que fica disponível no FKT Works sem Internet?'),
  'offline availability FAQ no longer contradicts Campo photo queue implementation'
);

SELECT ok(
  (SELECT count(*) = 2
   FROM public.fkt_support_faq
   WHERE module='works'
     AND question IN (
       'Como sincronizo os registos feitos sem Internet?',
       'O que fica disponível no FKT Works sem Internet?'
     )
     AND is_published
     AND reviewed_at IS NOT NULL),
  'both corrected FAQ remain published and carry a review timestamp'
);

SELECT * FROM finish();
ROLLBACK;

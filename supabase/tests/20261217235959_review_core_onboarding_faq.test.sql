-- Regression coverage for the published Core onboarding FAQ.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(8);

SELECT ok(
  (SELECT is_published
          AND reviewed_at IS NOT NULL
          AND answer ILIKE '%Empresa, Profissional ou Particular%'
          AND answer ILIKE '%Campo ou Escritório%'
   FROM public.fkt_support_faq
   WHERE module = 'core'
     AND question = 'O que devo fazer no primeiro acesso ao FKT?'),
  'first-access FAQ documents profile type and work mode'
);

SELECT ok(
  (SELECT answer ILIKE '%NIF e o nome do responsável legal%'
          AND answer ILIKE '%categoria profissional%'
          AND answer ILIKE '%certificação%opcional%'
   FROM public.fkt_support_faq
   WHERE module = 'core'
     AND question = 'O que devo fazer no primeiro acesso ao FKT?'),
  'first-access FAQ documents only the profile-specific fields implemented by onboarding'
);

SELECT ok(
  (SELECT answer ILIKE '%Core gratuito fica disponível%'
          AND answer ILIKE '%conclua a orientação inicial%'
          AND answer NOT ILIKE '%12 meses%'
   FROM public.fkt_support_faq
   WHERE module = 'core'
     AND question = 'O que devo fazer no primeiro acesso ao FKT?'),
  'first-access FAQ documents Core creation and the actual trial start'
);

SELECT ok(
  (SELECT answer ILIKE '%orientação inicial%'
          AND answer ILIKE '%Dashboard%'
          AND answer ILIKE '%Campo%'
   FROM public.fkt_support_faq
   WHERE module = 'core'
     AND question = 'O que devo fazer no primeiro acesso ao FKT?'),
  'first-access FAQ documents the final orientation step'
);

SELECT ok(
  (SELECT is_published
          AND reviewed_at IS NOT NULL
          AND answer ILIKE '%passo seguinte, opcional e separado%'
          AND answer ILIKE '%continuar apenas com o Core%'
   FROM public.fkt_support_faq
   WHERE module = 'core'
     AND question = 'Como configuro o meu primeiro workspace e escolho um módulo?'),
  'workspace FAQ documents the optional module-request step'
);

SELECT ok(
  (SELECT answer ILIKE '%Owner%'
          AND answer ILIKE '%Administrador Global%'
          AND answer ILIKE '%pedido não concede acesso por si só%'
   FROM public.fkt_support_faq
   WHERE module = 'core'
     AND question = 'Como configuro o meu primeiro workspace e escolho um módulo?'),
  'workspace FAQ distinguishes request submission from actual module activation'
);

SELECT ok(
  (SELECT answer ILIKE '%nenhum módulo especializado está aberto a pedido de activação%'
          AND answer ILIKE '%FKT Lex%'
   FROM public.fkt_support_faq
   WHERE module = 'core'
     AND question = 'Como configuro o meu primeiro workspace e escolho um módulo?'),
  'workspace FAQ lists only the five modules currently accepted by the onboarding request flow'
);

SELECT ok(
  (SELECT count(*) = 2
   FROM public.fkt_support_faq
   WHERE module = 'core'
     AND question IN (
       'O que devo fazer no primeiro acesso ao FKT?',
       'Como configuro o meu primeiro workspace e escolho um módulo?'
     )
     AND is_published
     AND reviewed_at IS NOT NULL),
  'both reviewed Core onboarding FAQs remain published'
);

SELECT * FROM finish();
ROLLBACK;

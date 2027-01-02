-- Verify account access is distinct from administrative module activation.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(7);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module='core' AND is_published
      AND question='Como funciona a aprovação da activação de um módulo?'
      AND answer ILIKE '%não dependem de aprovação manual%'
      AND answer ILIKE '%Owner%'
      AND answer ILIKE '%Administrador Global%'
  ),
  'the approval FAQ applies to module activation, not account registration'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module='core' AND is_published
      AND question='Como funciona a aprovação do acesso ao FKT?'
  ),
  'the obsolete account-approval FAQ question is no longer published'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module='core' AND is_published
      AND question='Como crio uma conta no FKT?'
      AND answer ILIKE '%não depende de aprovação manual%'
      AND answer ILIKE '%FKT Core%'
  ),
  'account creation FAQ no longer requires manual approval for Core'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module='core' AND is_published
      AND question='Como inicio sessão no FKT?'
      AND answer ILIKE '%FKT Portal%'
      AND answer ILIKE '%Plataforma FKT%'
      AND answer ILIKE '%não concede permissões%'
  ),
  'login FAQ reflects the current shared identity and destination routing'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module='core' AND is_published
      AND question='O que devo fazer no primeiro acesso ao FKT?'
      AND answer ILIKE '%sem aprovação manual%'
      AND answer ILIKE '%activação%'
  ),
  'first access FAQ separates Core use from module activation'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module='core' AND is_published
      AND question='Como configuro o meu primeiro workspace e escolho um módulo?'
      AND answer ILIKE '%sem aprovação manual%'
      AND answer ILIKE '%pedido%'
  ),
  'workspace setup FAQ separates account access from module activation'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module='core' AND is_published
      AND question IN (
        'Como crio uma conta no FKT?',
        'Como inicio sessão no FKT?',
        'O que devo fazer no primeiro acesso ao FKT?',
        'Como configuro o meu primeiro workspace e escolho um módulo?'
      )
      AND answer ILIKE '%conta fica pendente até decisão do Administrador Global%'
  ),
  'no published account FAQ retains the obsolete global approval gate'
);

SELECT * FROM finish();
ROLLBACK;

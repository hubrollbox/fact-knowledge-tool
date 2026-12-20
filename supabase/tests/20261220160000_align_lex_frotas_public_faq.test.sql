-- Verify public module FAQs distinguish planned scope from operational availability.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(14);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'lex' AND is_published
      AND question = 'O que inclui o FKT Lex?'
      AND answer ILIKE '%âmbito previsto%'
      AND answer ILIKE '%avaliação exclusivamente por convite%'
      AND answer ILIKE '%não está disponível para utilização operacional%'
  ),
  'Lex scope FAQ uses product language and states invitation-only evaluation'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'lex' AND question = 'O que inclui o MVP do FKT Lex?'
  ),
  'The technical MVP label is removed from the public Lex FAQ'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'lex' AND is_published
      AND question = 'Que âmbito está previsto no FKT Lex?'
      AND answer ILIKE '%avaliação exclusivamente por convite%'
      AND answer NOT ILIKE '%activação por workspace%'
  ),
  'Lex scope does not imply normal workspace activation'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'lex' AND is_published
      AND question = 'Como funciona a verificação de potenciais conflitos no FKT Lex?'
      AND answer ILIKE '%apreciação humana%'
      AND answer ILIKE '%mesmo workspace%'
      AND answer ILIKE '%não concede acesso operacional%'
  ),
  'Lex conflict-check scope retains human review and access limitations'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'lex' AND is_published
      AND question = 'O FKT Lex já pode ser utilizado?'
      AND answer ILIKE '%avaliação exclusivamente por convite%'
      AND answer ILIKE '%não existe pedido público de activação%'
      AND answer ILIKE '%não concede acesso automaticamente%'
  ),
  'Lex availability FAQ clearly states invitation-only evaluation and no operational access'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'fleet' AND is_published
      AND question = 'O que é o FKT Frotas?'
      AND answer ILIKE '%módulo especializado em preparação%'
      AND answer ILIKE '%não está disponível para utilização%'
  ),
  'Frotas overview describes planned scope rather than operational availability'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'fleet' AND is_published
      AND question = 'O FKT Frotas já está disponível?'
      AND answer ILIKE '%está em preparação%'
      AND answer ILIKE '%não está disponível para utilização, contratação ou pedido de activação%'
  ),
  'Frotas availability FAQ matches the public preparing state'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'fleet' AND is_published
      AND question ILIKE '%Fleet%'
  ),
  'Public Frotas FAQ uses the approved product name'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'fleet' AND is_published
      AND answer ILIKE '%testes controlados%'
  ),
  'Frotas FAQ no longer implies a controlled pilot'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'fleet' AND is_published
      AND question = 'Posso importar relatórios da Uber e da Bolt?'
      AND answer ILIKE '%não existe um formato de importação validado%'
      AND answer ILIKE '%não está disponível para utilização%'
  ),
  'Uber and Bolt import is not presented as an available integration'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'fleet' AND is_published
      AND question = 'Que informação está prevista no FKT Frotas?'
      AND answer ILIKE '%âmbito previsto%'
      AND answer ILIKE '%ainda não estão disponíveis para utilização%'
  ),
  'Frotas planned information is distinguished from available functionality'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'fleet' AND is_published
      AND question = 'O FKT Frotas tem GPS ou sincronização automática com plataformas?'
      AND answer ILIKE '%não inclui rastreamento GPS%'
      AND answer ILIKE '%não está disponível para utilização%'
  ),
  'Frotas FAQ accurately describes excluded integrations and availability'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'fleet' AND is_published
      AND question = 'Como funcionam os alertas de manutenção?'
      AND answer ILIKE '%leitura mais recente%'
      AND answer ILIKE '%não estimam quilometragem futura%'
  ),
  'Frotas maintenance alert description avoids unsupported future estimates'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'fleet' AND is_published
      AND question = 'O custo dos eventos é visível a todos os utilizadores?'
      AND answer ILIKE '%permissões económicas%'
      AND answer ILIKE '%não constitui contabilidade certificada%'
  ),
  'Frotas economic information remains subject to permissions and human review'
);

SELECT * FROM finish();
ROLLBACK;

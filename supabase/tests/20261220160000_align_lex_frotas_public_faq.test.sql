-- Confirma que as FAQ públicas distinguem o âmbito previsto da disponibilidade operacional.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(14);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'lex' AND is_published
      AND question = 'O que inclui o FKT Jurídico?'
      AND answer ILIKE '%âmbito previsto%'
      AND answer ILIKE '%avaliação exclusivamente por convite%'
      AND answer ILIKE '%não está disponível para utilização operacional%'
  ),
  'A FAQ do Jurídico usa a nomenclatura oficial e indica a avaliação por convite'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'lex' AND question = 'O que inclui o MVP do FKT Jurídico?'
  ),
  'A designação técnica MVP foi removida da FAQ pública do Jurídico'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'lex' AND is_published
      AND question = 'Que âmbito está previsto no FKT Jurídico?'
      AND answer ILIKE '%avaliação exclusivamente por convite%'
      AND answer NOT ILIKE '%activação por workspace%'
  ),
  'O âmbito do Jurídico não sugere activação normal no espaço de trabalho'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'lex' AND is_published
      AND question = 'Como funciona a verificação de potenciais conflitos no FKT Jurídico?'
      AND answer ILIKE '%apreciação humana%'
      AND answer ILIKE '%mesmo workspace%'
      AND answer ILIKE '%não concede acesso operacional%'
  ),
  'A verificação de conflitos no Jurídico mantém a apreciação humana e os limites de acesso'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'lex' AND is_published
      AND question = 'O FKT Jurídico já pode ser utilizado?'
      AND answer ILIKE '%avaliação exclusivamente por convite%'
      AND answer ILIKE '%não existe pedido público de activação%'
      AND answer ILIKE '%não concede acesso automaticamente%'
  ),
  'A FAQ de disponibilidade do Jurídico indica avaliação por convite e ausência de acesso operacional'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'fleet' AND is_published
      AND question = 'O que é o FKT Frotas?'
      AND answer ILIKE '%módulo especializado em preparação%'
      AND answer ILIKE '%não está disponível para utilização%'
  ),
  'A apresentação de Frotas descreve o âmbito previsto e os limites de disponibilidade'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'fleet' AND is_published
      AND question = 'O FKT Frotas já está disponível?'
      AND answer ILIKE '%não está disponível para utilização geral%'
      AND answer ILIKE '%activação expressa pelo Administrador Global%'
  ),
  'A FAQ de disponibilidade de Frotas descreve correctamente o acesso'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'fleet' AND is_published
      AND question = 'O que é o FKT Frotas?'
  )
  AND NOT EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'fleet' AND is_published
      AND question ILIKE '%Fleet%'
  ),
  'A FAQ pública utiliza a designação oficial FKT Frotas'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'fleet' AND is_published
      AND answer ILIKE '%testes controlados%'
  ),
  'A FAQ de Frotas não sugere a existência de um piloto disponível'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'fleet' AND is_published
      AND question = 'Posso importar relatórios da Uber e da Bolt?'
      AND answer ILIKE '%não existe um formato de importação validado%'
      AND answer ILIKE '%não está disponível para utilização%'
  ),
  'A importação de relatórios Uber e Bolt não é apresentada como integração disponível'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'fleet' AND is_published
      AND question = 'Que informação está prevista no FKT Frotas?'
      AND answer ILIKE '%âmbito previsto%'
      AND answer ILIKE '%ainda não estão disponíveis para utilização%'
  ),
  'O âmbito de Frotas é distinguido das funcionalidades disponíveis'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'fleet' AND is_published
      AND question = 'O FKT Frotas tem GPS ou sincronização automática com plataformas?'
      AND answer ILIKE '%não inclui rastreamento GPS%'
      AND answer ILIKE '%não está disponível para utilização%'
  ),
  'A FAQ de Frotas descreve correctamente as integrações excluídas e a disponibilidade'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'fleet' AND is_published
      AND question = 'Como funcionam os alertas de manutenção?'
      AND answer ILIKE '%leitura mais recente%'
      AND answer ILIKE '%não estimam quilometragem futura%'
  ),
  'A descrição dos alertas de manutenção não promete estimativas futuras não suportadas'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'fleet' AND is_published
      AND question = 'O custo dos eventos é visível a todos os utilizadores?'
      AND answer ILIKE '%permissões económicas%'
      AND answer ILIKE '%não constitui contabilidade certificada%'
  ),
  'A informação económica de Frotas depende de permissões e apreciação humana'
);

SELECT * FROM finish();
ROLLBACK;

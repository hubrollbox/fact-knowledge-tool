-- Verify Core FAQ wording matches the workspace model and current module request gates.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(10);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core' AND question = 'Como abro ou activo um módulo?'
      AND is_published
      AND answer ILIKE '%nenhum módulo especializado está aberto a pedido%'
  ),
  'The canonical module FAQ remains published and states that no module is requestable'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core' AND question = 'Como abro ou activo um módulo?'
      AND answer ILIKE '%FKT Lex está em avaliação exclusivamente por convite%'
      AND answer ILIKE '%não concede acesso operacional%'
  ),
  'Lex evaluation is distinguished from operational access'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core' AND question = 'Como configuro o meu primeiro workspace e escolho um módulo?'
      AND answer ILIKE '%nenhum módulo especializado está aberto a pedido de activação%'
  ),
  'Initial setup does not promise activation requests'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core' AND question = 'Como funciona a aprovação da activação de um módulo?'
      AND answer ILIKE '%pedido, por si só, não concede acesso%'
      AND answer ILIKE '%nenhum módulo está aberto a pedido%'
  ),
  'The approval FAQ explains the gate and current absence of requests'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core' AND question = 'O que devo fazer no primeiro acesso ao FKT?'
      AND answer ILIKE '%nenhum módulo especializado está aberto a pedido%'
  ),
  'First access instructions do not promise unavailable module requests'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core' AND question = 'Porque não consigo activar outro módulo?'
      AND answer ILIKE '%critérios funcionais, de segurança e de privacidade%'
      AND answer ILIKE '%nenhum módulo está aberto a pedido%'
  ),
  'The module activation FAQ reflects the actual pilot gate'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core' AND question = 'Como estão organizadas as ferramentas do FKT?'
      AND answer ILIKE '%Owner, Editor ou Viewer%'
      AND answer ILIKE '%vários espaços de trabalho%'
  ),
  'Workspace overview uses the current roles and multi-workspace model'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core' AND question = 'Tenho acesso a vários workspaces. Como escolho onde trabalhar?'
      AND answer ILIKE '%Owner, Editor e Viewer%'
  ),
  'Workspace selection uses the current role names'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core' AND question = 'Porque não vejo uma opção ou não consigo executar uma operação?'
      AND answer ILIKE '%O Owner gere os membros%'
      AND answer ILIKE '%O Administrador Global%'
      AND answer NOT ILIKE '%administrador do espaço de trabalho%'
  ),
  'Permissions guidance does not invent a workspace administrator role'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core' AND question = 'Como está organizada a plataforma FKT?'
      AND answer ILIKE '%Owner, Editor ou Viewer%'
      AND answer ILIKE '%vários workspaces%'
  ),
  'Platform overview consistently documents workspace roles and scope'
);

SELECT * FROM finish();
ROLLBACK;

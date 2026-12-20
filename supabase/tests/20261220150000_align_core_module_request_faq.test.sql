-- Verify the Core FAQ does not promise module requests before the pilot gates.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(4);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core'
      AND question = 'Como abro ou activo um módulo?'
      AND is_published
  ),
  'The canonical Core module activation FAQ remains published'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core'
      AND question = 'Como abro ou activo um módulo?'
      AND answer ILIKE '%nenhum módulo especializado está aberto a pedido%'
  ),
  'The FAQ states that no specialized module is currently requestable'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core'
      AND question = 'Como abro ou activo um módulo?'
      AND answer ILIKE '%FKT Lex está em avaliação exclusivamente por convite%'
      AND answer ILIKE '%não concede acesso operacional%'
  ),
  'The FAQ distinguishes Lex invitation-only evaluation from operational access'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core'
      AND question = 'Como abro ou activo um módulo?'
      AND (
        answer ILIKE '%pode pedir Works%'
        OR answer ILIKE '%pode pedir Inspect%'
        OR answer ILIKE '%pode pedir Perito%'
        OR answer ILIKE '%pode pedir Vet%'
        OR answer ILIKE '%pode pedir Lex%'
      )
  ),
  'The FAQ no longer lists unavailable modules as requestable'
);

SELECT * FROM finish();
ROLLBACK;

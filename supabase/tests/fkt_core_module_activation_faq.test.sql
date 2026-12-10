CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(3);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core'
      AND question = 'Como abro ou activo um módulo?'
      AND answer ILIKE '%pedido de acesso indicado na respectiva página%'
      AND answer ILIKE '%não activa o módulo automaticamente%'
      AND answer ILIKE '%Administrador Global%'
  ),
  'module catalogue FAQ distinguishes access requests from activation'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core'
      AND question = 'Como escolho ou altero o módulo activo?'
      AND answer ILIKE '%já esteja activo no workspace%'
      AND answer ILIKE '%selector de módulos%'
      AND answer ILIKE '%Administrador Global%'
  ),
  'module selection FAQ limits selection to already active modules'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core'
      AND question = 'Porque não consigo activar outro módulo?'
      AND answer ILIKE '%não é feita directamente pelos membros%'
      AND answer ILIKE '%autorização do Administrador Global%'
      AND answer ILIKE '%Ajuda e Suporte%'
  ),
  'module activation FAQ identifies the platform activation authority and support route'
);

SELECT * FROM finish();
ROLLBACK;

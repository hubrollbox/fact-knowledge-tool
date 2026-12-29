CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(3);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core'
      AND question = 'Onde encontro as Tarefas no FKT?'
      AND NOT is_published
      AND reviewed_at IS NULL),
  'navigation FAQ is staged as an unpublished draft'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core'
      AND question = 'O que posso criar através da opção «Criar»?'
      AND NOT is_published
      AND reviewed_at IS NULL),
  'global create FAQ is staged as an unpublished draft'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core'
      AND question = 'Porque não aparece uma opção de criação de um módulo?'
      AND NOT is_published
      AND reviewed_at IS NULL),
  'module visibility FAQ is staged as an unpublished draft'
);

SELECT * FROM finish();
ROLLBACK;

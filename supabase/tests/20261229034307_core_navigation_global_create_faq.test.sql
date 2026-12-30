-- Verify the Core navigation and global-create FAQ remain unpublished drafts
-- until their interface paths have been validated in the published application.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;

SELECT plan(9);

SELECT is(
  (SELECT count(*)::integer FROM public.fkt_support_faq
   WHERE module = 'core' AND question = 'Onde encontro as Tarefas no FKT?'),
  1,
  'A FAQ de localização das Tarefas existe uma única vez'
);
SELECT is(
  (SELECT is_published FROM public.fkt_support_faq
   WHERE module = 'core' AND question = 'Onde encontro as Tarefas no FKT?'),
  false,
  'A FAQ de localização das Tarefas permanece em rascunho'
);
SELECT is(
  (SELECT reviewed_at IS NULL FROM public.fkt_support_faq
   WHERE module = 'core' AND question = 'Onde encontro as Tarefas no FKT?'),
  true,
  'A FAQ de localização das Tarefas não está marcada como revista'
);

SELECT is(
  (SELECT count(*)::integer FROM public.fkt_support_faq
   WHERE module = 'core' AND question = 'O que posso criar através da opção «Criar»?'),
  1,
  'A FAQ da opção global Criar existe uma única vez'
);
SELECT is(
  (SELECT is_published FROM public.fkt_support_faq
   WHERE module = 'core' AND question = 'O que posso criar através da opção «Criar»?'),
  false,
  'A FAQ da opção global Criar permanece em rascunho'
);
SELECT is(
  (SELECT reviewed_at IS NULL FROM public.fkt_support_faq
   WHERE module = 'core' AND question = 'O que posso criar através da opção «Criar»?'),
  true,
  'A FAQ da opção global Criar não está marcada como revista'
);

SELECT is(
  (SELECT count(*)::integer FROM public.fkt_support_faq
   WHERE module = 'core' AND question = 'Porque não aparece uma opção de criação de um módulo?'),
  1,
  'A FAQ sobre opções de criação por módulo existe uma única vez'
);
SELECT is(
  (SELECT is_published FROM public.fkt_support_faq
   WHERE module = 'core' AND question = 'Porque não aparece uma opção de criação de um módulo?'),
  false,
  'A FAQ sobre opções de criação por módulo permanece em rascunho'
);
SELECT is(
  (SELECT reviewed_at IS NULL FROM public.fkt_support_faq
   WHERE module = 'core' AND question = 'Porque não aparece uma opção de criação de um módulo?'),
  true,
  'A FAQ sobre opções de criação por módulo não está marcada como revista'
);

SELECT * FROM finish();
ROLLBACK;

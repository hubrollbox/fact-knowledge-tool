-- Verify Core FAQ consolidation preserves distinct account and module help.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(6);

SELECT ok(
  NOT (SELECT is_published FROM public.fkt_support_faq
       WHERE module='core' AND question='Como crio uma conta ou inicio sessão no FKT?'),
  'combined account FAQ is unpublished in favour of separate create/sign-in answers'
);

SELECT ok(
  (SELECT is_published FROM public.fkt_support_faq
   WHERE module='core' AND question='Como crio uma conta no FKT?')
  AND
  (SELECT is_published FROM public.fkt_support_faq
   WHERE module='core' AND question='Como inicio sessão no FKT?'),
  'separate account creation and sign-in FAQs remain public'
);

SELECT ok(
  NOT (SELECT is_published FROM public.fkt_support_faq
       WHERE module='core' AND question='Como utilizo a pesquisa transversal?'),
  'duplicate transversal search FAQ is unpublished'
);

SELECT ok(
  (SELECT count(*)=1 FROM public.fkt_support_faq
   WHERE module='core' AND is_published
     AND question IN ('Como utilizo a pesquisa transversal?','Como utilizo a pesquisa transversal do FKT?')),
  'one canonical transversal search FAQ remains public'
);

SELECT ok(
  NOT (SELECT is_published FROM public.fkt_support_faq
       WHERE module='core' AND question='A pesquisa encontra texto dentro dos ficheiros PDF e documentos?'),
  'duplicate file-content search FAQ is unpublished'
);

SELECT ok(
  (SELECT answer ILIKE '%vários módulos estiverem activos%'
       AND answer ILIKE '%não existe um módulo exclusivo%'
       AND answer ILIKE '%pedido de activação não concede acesso%'
       AND answer ILIKE '%Administrador Global%'
   FROM public.fkt_support_faq
   WHERE module='core' AND is_published
     AND question='Como escolho ou altero o módulo activo?')
  AND NOT (SELECT is_published FROM public.fkt_support_faq
       WHERE module='core' AND question='Como mudo o módulo activo do meu workspace?'),
  'module switching has one canonical answer consistent with the activation flow'
);

SELECT * FROM finish();
ROLLBACK;

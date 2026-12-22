-- Verify public FAQ wording and publication state match module availability.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(9);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'core' AND is_published
      AND question IN (
        'Porque não encontro uma funcionalidade nas perguntas frequentes?',
        'Como configuro o meu primeiro workspace e escolho um módulo?',
        'O que devo fazer no primeiro acesso ao FKT?',
        'Como escolho ou altero o módulo activo?',
        'Porque não consigo activar outro módulo?'
      )
      AND (answer ILIKE '%em preparação%' OR answer ILIKE '%piloto%' OR answer ILIKE '%validação%')
  ),
  'Core public FAQ no longer expose internal preparation or pilot status'
);

SELECT ok(
  (SELECT count(*) = 6 FROM public.fkt_support_faq
   WHERE module = 'lex' AND NOT is_published
     AND question IN (
      'Como organizo os factos de um processo?',
      'Como crio um processo no FKT Jurídico?',
      'Como estruturo as questões jurídicas e ligo fontes?',
      'Como guardo e revejo uma conclusão FIRAC?',
      'Como obtenho um relatório FIRAC em PDF?',
      'Como funciona o versionamento das conclusões?'
     )),
  'six operational Lex FAQ are unpublished'
);

SELECT ok(
  (SELECT count(*) = 5 FROM public.fkt_support_faq
   WHERE module = 'vet' AND NOT is_published
     AND question IN (
      'Como crio a ficha de um animal?',
      'Que dados posso guardar na ficha de um animal?',
      'Como consulto ou acrescento informação clínica?',
      'Como arquivo ou restauro a ficha de um animal?',
      'Onde consulto as ninhadas em que um animal participou?'
     )),
  'five operational Vet FAQ are unpublished'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
   WHERE module = 'lex' AND is_published
     AND question = 'O FKT Jurídico presta aconselhamento jurídico?'),
  'Lex professional-limit disclaimer remains public'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
   WHERE module = 'vet' AND is_published
     AND question = 'O FKT Vet já pode ser utilizado?'
     AND answer ILIKE '%acesso%ainda não está aberto%'),
  'Vet availability answer remains public and accurate'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
   WHERE module = 'lex' AND is_published
     AND question = 'O FKT Jurídico já pode ser utilizado?'
     AND answer ILIKE '%avaliação exclusivamente por convite%'
     AND answer ILIKE '%não concede acesso automaticamente%'),
  'Lex availability answer reflects invitation-only evaluation without access'
);

SELECT ok(
  NOT EXISTS (SELECT 1 FROM public.fkt_support_faq
   WHERE module IN ('lex','vet') AND is_published
     AND question IN (
      'Como organizo os factos de um processo?',
      'Como crio um processo no FKT Jurídico?',
      'Como estruturo as questões jurídicas e ligo fontes?',
      'Como guardo e revejo uma conclusão FIRAC?',
      'Como obtenho um relatório FIRAC em PDF?',
      'Como funciona o versionamento das conclusões?',
      'Como crio a ficha de um animal?',
      'Que dados posso guardar na ficha de um animal?',
      'Como consulto ou acrescento informação clínica?',
      'Como arquivo ou restauro a ficha de um animal?',
      'Onde consulto as ninhadas em que um animal participou?'
     )),
  'no operational Lex or Vet FAQ remain public'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
   WHERE module = 'vet' AND is_published
     AND question = 'Que âmbito está previsto no FKT Vet?'
     AND answer NOT ILIKE '%em preparação%'),
  'Vet scope description remains public without internal status wording'
);

SELECT ok(
  (SELECT count(*) = 5 FROM public.fkt_support_faq
   WHERE module = 'compliance' AND is_published
     AND question IN (
       'O que é o FKT Compliance?',
       'A quem se destina o FKT Compliance?',
       'Que legislação está no âmbito inicial do FKT Compliance?',
       'O FKT Compliance garante que uma organização cumpre o RGPD?',
       'O FKT Compliance já está disponível?'
     )),
  'five non-operational Compliance scope and availability FAQ remain public'
);

SELECT * FROM finish();
ROLLBACK;

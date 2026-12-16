-- Verify public FAQ reflects the FKT Core V1 access and activation rules.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(14);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
   WHERE module='core' AND is_published
     AND question='Como funciona a aprovação da activação de um módulo?'
     AND answer ILIKE '%não dependem de aprovação manual%'
     AND answer ILIKE '%Owner%' AND answer ILIKE '%Administrador Global%'),
  'public FAQ explains administrative approval for module activation'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
   WHERE module='core' AND is_published
     AND question='Como crio uma conta no FKT?'
     AND answer ILIKE '%confirme o endereço%' AND answer ILIKE '%não depende de aprovação manual%'
     AND answer ILIKE '%FKT Core%'),
  'account creation FAQ separates email confirmation from Core access'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
   WHERE module='core' AND is_published
     AND question='Como inicio sessão no FKT?'
     AND answer ILIKE '%não depende de aprovação manual%'
     AND answer NOT ILIKE '%conta tem de ter sido aprovada%'),
  'login FAQ does not require manual account approval for Core'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
   WHERE module='core' AND is_published
     AND question='O que devo fazer no primeiro acesso ao FKT?'
     AND answer ILIKE '%configuração inicial%' AND answer ILIKE '%pedido%'
     AND answer ILIKE '%Administrador Global%'),
  'first access FAQ reflects the progressive onboarding flow'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
   WHERE module='core' AND is_published
     AND question='Como configuro o meu primeiro workspace e escolho um módulo?'
     AND answer ILIKE '%continuar apenas com o Core%'),
  'workspace setup FAQ allows continuing with Core only'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
   WHERE module='core' AND is_published
     AND question='Como escolho ou altero o módulo activo?'
     AND answer ILIKE '%pedido de activação%' AND answer ILIKE '%não concede acesso%'),
  'module selection FAQ distinguishes request from activation'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
   WHERE module='core' AND is_published
     AND question='Porque não consigo activar outro módulo?'
     AND answer ILIKE '%Works%' AND answer ILIKE '%Inspect%'
     AND answer ILIKE '%Perito%' AND answer ILIKE '%Lex%' AND answer ILIKE '%Vet%'
     AND answer ILIKE '%Compliance%'),
  'module activation FAQ identifies the current requestable module allowlist'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
   WHERE module='core' AND is_published
     AND question='Como abro ou activo um módulo?'
     AND answer ILIKE '%Administrador Global%' AND answer ILIKE '%Compliance%'),
  'module opening FAQ explains administrative activation and Compliance exclusion'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
   WHERE module='core' AND is_published
     AND question='Durante quanto tempo posso utilizar o FKT Core gratuitamente?'
     AND answer ILIKE '%FKT Core é gratuito%'
     AND answer ILIKE '%Termos e Condições%'
     AND answer NOT ILIKE '%12 meses%'
     AND answer NOT ILIKE '%Administrador Global%'
     AND answer NOT ILIKE '%prorrogação%'
     AND answer NOT ILIKE '%módulo operacional%'),
  'public Core FAQ describes free access without disclosing internal trial rules'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
   WHERE module='core' AND is_published
     AND question='Durante quanto tempo posso utilizar o FKT Core gratuitamente?'
     AND reviewed_at IS NULL),
  'changed public Core FAQ is not marked reviewed before functional validation'
);

SELECT ok(
  NOT EXISTS (SELECT 1 FROM public.fkt_support_faq
   WHERE module='core' AND is_published
     AND question IN (
       'Como crio uma conta no FKT?',
       'Como inicio sessão no FKT?',
       'O que devo fazer no primeiro acesso ao FKT?',
       'Como configuro o meu primeiro workspace e escolho um módulo?',
       'Como escolho ou altero o módulo activo?',
       'Porque não consigo activar outro módulo?',
       'Como abro ou activo um módulo?'
     )
     AND (answer ILIKE '%em preparação%' OR answer ILIKE '%piloto%' OR answer ILIKE '%validação%')),
  'updated Core access FAQ contain no stale preparation or pilot wording'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
   WHERE module='compliance' AND is_published
     AND question='O que é o FKT Compliance?'
     AND answer NOT ILIKE '%em preparação%'),
  'Compliance scope FAQ no longer uses internal preparation wording'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
   WHERE module='compliance' AND is_published
     AND question='O FKT Compliance já está disponível?'
     AND answer ILIKE '%não está actualmente disponível para pedido de activação%'),
  'Compliance availability FAQ reflects its exclusion from V1 activation requests'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
   WHERE module='core' AND is_published
     AND question='Quem pode criar ou alterar perguntas frequentes?'
     AND answer ILIKE '%Owner%' AND answer ILIKE '%Editor%'
     AND answer NOT ILIKE '%administradores dos espaços de trabalho%'),
  'FAQ permissions use the approved workspace role model'
);

SELECT * FROM finish();
ROLLBACK;

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

SELECT plan(5);

SELECT ok(EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module='core' AND is_published
    AND question='Qual é a diferença entre «FKT Portal» e «Entrar na Plataforma FKT»?'
    AND answer ILIKE '%pessoas externas%'
    AND answer ILIKE '%utilizadores que trabalham directamente%'
    AND answer ILIKE '%não concede permissões%'
), 'A FAQ distingue os dois destinos e não promete permissões automáticas');

SELECT ok(EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module='core' AND is_published
    AND question='O FKT Portal e a Plataforma FKT usam a mesma conta?'
    AND answer ILIKE '%mesma identidade%'
    AND answer ILIKE '%não cria um workspace%'
), 'A FAQ explica a identidade comum e a separação de contextos');

SELECT ok(EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module='core' AND is_published
    AND question='O FKT Core exige uma subscrição?'
    AND answer ILIKE '%é gratuito%'
    AND answer ILIKE '%não existe uma subscrição paga%'
), 'A FAQ confirma o Core gratuito sem subscrição de plataforma');

SELECT ok(EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module='core' AND is_published
    AND question='Como são calculados os preços dos módulos FKT?'
    AND answer ILIKE '%5%'
    AND answer ILIKE '%não são cumulativos%'
    AND answer ILIKE '%valor por viatura%'
), 'A FAQ resume descontos e a componente variável de Frotas');

SELECT ok(EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module='core' AND is_published
    AND question='Posso contratar e pagar módulos directamente na plataforma?'
    AND answer ILIKE '%não existe checkout%'
    AND answer ILIKE '%não existe%'
), 'A FAQ não anuncia checkout nem cobrança automática');

SELECT * FROM finish();

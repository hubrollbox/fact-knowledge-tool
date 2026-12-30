CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

SELECT plan(10);

SELECT ok(EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module='core' AND is_published
    AND question='O que é o FKT Portal?'
    AND answer ILIKE '%pessoas externas%'
    AND answer ILIKE '%não cria uma conta interna%'
), 'A FAQ define o Portal como acesso externo sem membership interna');

SELECT ok(EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module='core' AND is_published
    AND question='Quem deve utilizar o FKT Portal?'
    AND answer ILIKE '%exclusivamente%'
    AND answer ILIKE '%colaboradores e membros internos%'
), 'A FAQ distingue utilizadores externos de colaboradores');

SELECT ok(EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module='core' AND is_published
    AND question='O Portal cria uma conta ou um workspace separado?'
    AND answer ILIKE '%mesma identidade%'
    AND answer ILIKE '%externa numa organização e membro interno noutra%'
), 'A FAQ explica a identidade comum e o isolamento por organização');

SELECT ok(EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module='core' AND is_published
    AND question='Como aceito um convite para o FKT Portal?'
    AND answer ILIKE '%utilização única%'
    AND answer ILIKE '%endereço de email convidado%'
), 'A FAQ explica a aceitação autenticada de convite');

SELECT ok(EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module='core' AND is_published
    AND question='O convite do Portal dá acesso a todos os dados da organização?'
    AND answer ILIKE '%concessões específicas%'
    AND answer ILIKE '%verificadas no servidor%'
), 'A FAQ esclarece que convite não equivale a acesso geral');

SELECT ok(EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module='core' AND is_published
    AND question='Posso utilizar o Portal em mais do que uma organização?'
    AND answer ILIKE '%revogação numa organização%'
), 'A FAQ cobre relações externas multi-organização');

SELECT ok(EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module='fleet' AND is_published
    AND question='O que pode fazer um motorista no Portal do Motorista?'
    AND answer ILIKE '%checklists%'
    AND answer ILIKE '%não tem acesso à frota geral%'
), 'A FAQ descreve capacidades e limites do motorista');

SELECT ok(EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module='fleet' AND is_published
    AND question='Como é concedido ou retirado o acesso de um motorista?'
    AND answer ILIKE '%afectação concreta%'
    AND answer ILIKE '%histórico é preservado%'
), 'A FAQ explica concessão e revogação de acesso');

SELECT ok(EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module='fleet' AND is_published
    AND question='O motorista pode carregar fotografias ou documentos no Portal?'
    AND answer ILIKE '%Ainda não%'
    AND answer ILIKE '%antimalware%'
), 'A FAQ não anuncia uploads ainda indisponíveis');

SELECT ok(EXISTS (
  SELECT 1 FROM public.fkt_support_faq
  WHERE module='fleet' AND is_published
    AND question='O Portal do Motorista está disponível para qualquer pessoa?'
    AND answer ILIKE '%por convite%'
    AND answer ILIKE '%afectação Fleet%'
), 'A FAQ descreve as condições de acesso ao Portal do Motorista');

SELECT * FROM finish();

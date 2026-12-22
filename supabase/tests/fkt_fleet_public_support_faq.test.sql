CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

SELECT plan(9);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.fkt_support_faq'::regclass
      AND conname='fkt_support_faq_module_check'
      AND pg_get_constraintdef(oid) LIKE '%fleet%'
  ),
  'A FAQ pública aceita o módulo Frotas'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.fkt_support_tickets'::regclass
      AND conname='fkt_support_tickets_module_check'
      AND pg_get_constraintdef(oid) LIKE '%fleet%'
  ),
  'Os pedidos de suporte aceitam o módulo Frotas'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module='fleet' AND is_published
      AND question='O que é o FKT Frotas?'),
  'A FAQ pública de Frotas explica o módulo e a sua disponibilidade'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module='fleet' AND is_published
      AND question='Posso importar relatórios da Uber e da Bolt?'
      AND answer ILIKE '%formato de importação validado especificamente%'
      AND answer ILIKE '%nem sincronização automática%'),
  'A FAQ de Frotas não promete integrações por validar'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module='fleet' AND is_published
      AND question='O FKT Frotas já está disponível?'
      AND answer ILIKE '%não está disponível para utilização geral%'
      AND answer ILIKE '%activação expressa pelo Administrador Global%'),
  'A FAQ de Frotas indica os limites de disponibilidade'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module='fleet' AND is_published
      AND question='O FKT Frotas calcula automaticamente o lucro?'
      AND answer ILIKE '%revisão humana%'
      AND answer ILIKE '%sem bases completas%'),
  'A FAQ de Frotas evita alegações não sustentadas sobre lucros'
);


SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module='fleet' AND is_published
      AND question='Como funcionam os alertas de manutenção?'
      AND answer ILIKE '%leitura mais recente%'
      AND answer ILIKE '%não estimam quilometragem futura%'),
  'A FAQ de Frotas explica os alertas de manutenção baseados no odómetro'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module='fleet' AND is_published
      AND question='Que eventos posso registar?'
      AND answer ILIKE '%não podem ser editados ou eliminados%'),
  'A FAQ de Frotas explica o histórico de eventos sem edição ou eliminação'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module='fleet' AND is_published
      AND question='Que informação está prevista no FKT Frotas?'
      AND answer ILIKE '%afectações temporais%'
      AND answer ILIKE '%eventos operacionais%'
      AND answer ILIKE '%ainda não estão disponíveis para utilização%'),
  'A FAQ de Frotas descreve o âmbito previsto sem alegar disponibilidade geral'
);

SELECT * FROM finish();

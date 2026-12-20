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
  'Public FAQ accepts Fleet module'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.fkt_support_tickets'::regclass
      AND conname='fkt_support_tickets_module_check'
      AND pg_get_constraintdef(oid) LIKE '%fleet%'
  ),
  'Support tickets accept Fleet module'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module='fleet' AND is_published
      AND question='O que é o FKT Frotas?'),
  'Frotas public FAQ explains the module and its availability'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module='fleet' AND is_published
      AND question='Posso importar relatórios da Uber e da Bolt?'
      AND answer ILIKE '%formato de importação validado especificamente%'
      AND answer ILIKE '%nem sincronização automática%'),
  'Fleet FAQ does not promise unvalidated integrations'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module='fleet' AND is_published
      AND question='O FKT Frotas já está disponível?'
      AND answer ILIKE '%está em preparação%'
      AND answer ILIKE '%não está disponível para utilização, contratação ou pedido de activação%'),
  'Frotas FAQ states preparation without implying controlled testing or commercial availability'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module='fleet' AND is_published
      AND question='O FKT Frotas calcula automaticamente o lucro?'
      AND answer ILIKE '%revisão humana%'
      AND answer ILIKE '%sem bases completas%'),
  'Frotas FAQ avoids unsupported profit claims'
);


SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module='fleet' AND is_published
      AND question='Como funcionam os alertas de manutenção?'
      AND answer ILIKE '%leitura mais recente%'
      AND answer ILIKE '%não estimam quilometragem futura%'),
  'Fleet FAQ explains odometer-based maintenance alerts'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module='fleet' AND is_published
      AND question='Que eventos posso registar?'
      AND answer ILIKE '%não podem ser editados ou eliminados%'),
  'Frotas FAQ explains append-only operational events'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module='fleet' AND is_published
      AND question='Que informação está prevista no FKT Frotas?'
      AND answer ILIKE '%afectações temporais%'
      AND answer ILIKE '%eventos operacionais%'
      AND answer ILIKE '%ainda não estão disponíveis para utilização%'),
  'Frotas FAQ describes planned scope without claiming operational availability'
);

SELECT * FROM finish();

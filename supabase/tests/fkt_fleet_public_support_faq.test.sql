CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

SELECT plan(6);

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
      AND question='O que é o FKT Fleet?'),
  'Fleet public FAQ explains the module'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module='fleet' AND is_published
      AND question='Posso importar relatórios da Uber e da Bolt?'
      AND answer ILIKE '%formatos concretos têm de ser validados%'
      AND answer ILIKE '%Não anunciamos sincronização automática%'),
  'Fleet FAQ does not promise unvalidated integrations'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module='fleet' AND is_published
      AND question='O FKT Fleet já está disponível?'
      AND answer ILIKE '%testes controlados%'
      AND answer ILIKE '%não foi anunciada%'),
  'Fleet FAQ communicates controlled testing status without claiming commercial availability'
);

SELECT ok(
  EXISTS (SELECT 1 FROM public.fkt_support_faq
    WHERE module='fleet' AND is_published
      AND question='O FKT Fleet calcula automaticamente o lucro?'
      AND answer ILIKE '%revisão humana%'
      AND answer ILIKE '%sem bases completas%'),
  'Fleet FAQ avoids unsupported profit claims'
);

SELECT * FROM finish();

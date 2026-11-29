-- Verify FKT Inspect help-centre integration.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(5);

-- Future workflows stay unpublished until implemented and released; the public help centre only counts usable guidance.

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.fkt_support_faq'::regclass
      AND conname='fkt_support_faq_module_check'
      AND pg_get_constraintdef(oid) LIKE '%inspect%'
  ),
  'FAQ accepts the Inspect module'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.fkt_support_tickets'::regclass
      AND conname='fkt_support_tickets_module_check'
      AND pg_get_constraintdef(oid) LIKE '%inspect%'
  ),
  'support tickets accept the Inspect module'
);

SELECT is(
  (SELECT count(*)::integer FROM public.fkt_support_faq
   WHERE module='inspect' AND is_published) >= 7,
  true,
  'at least seven currently usable Inspect FAQs are published'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module='inspect'
      AND question='O FKT Inspect já está disponível?'
      AND answer ILIKE '%ainda não pode ser activado%'
      AND answer ILIKE '%em desenvolvimento%'
      AND is_published
  ),
  'published Inspect availability FAQ clearly states that the module is not yet available'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module='inspect'
      AND question='Que trabalho pretende apoiar?'
      AND answer ILIKE '%temperaturas%'
      AND answer ILIKE '%higienização%'
      AND answer ILIKE '%recepção de mercadorias%'
      AND answer ILIKE '%rastreabilidade%'
      AND answer ILIKE '%validades%'
      AND is_published
  ),
  'published Inspect FAQ describes the full daily HACCP scope'
);

SELECT * FROM finish();
ROLLBACK;

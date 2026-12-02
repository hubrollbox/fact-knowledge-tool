-- Add FKT Perito to support metadata without enabling the application module.
-- FKT Dev remains accepted for historical tickets and FAQ records.
ALTER TABLE public.fkt_support_faq
  DROP CONSTRAINT IF EXISTS fkt_support_faq_module_check;
ALTER TABLE public.fkt_support_faq
  ADD CONSTRAINT fkt_support_faq_module_check
  CHECK (module IN ('core', 'works', 'lex', 'vet', 'dev', 'inspect', 'perito'));

ALTER TABLE public.fkt_support_tickets
  DROP CONSTRAINT IF EXISTS fkt_support_tickets_module_check;
ALTER TABLE public.fkt_support_tickets
  ADD CONSTRAINT fkt_support_tickets_module_check
  CHECK (module IN ('core', 'works', 'lex', 'vet', 'dev', 'inspect', 'perito'));

-- Allow support requests and FAQ metadata to reference FKT Compliance.
-- This does not activate the module or publish its internal preparation FAQ.
ALTER TABLE public.fkt_support_faq
  DROP CONSTRAINT IF EXISTS fkt_support_faq_module_check;
ALTER TABLE public.fkt_support_faq
  ADD CONSTRAINT fkt_support_faq_module_check
  CHECK (module IN ('core', 'works', 'lex', 'vet', 'dev', 'inspect', 'perito', 'compliance'));

ALTER TABLE public.fkt_support_tickets
  DROP CONSTRAINT IF EXISTS fkt_support_tickets_module_check;
ALTER TABLE public.fkt_support_tickets
  ADD CONSTRAINT fkt_support_tickets_module_check
  CHECK (module IN ('core', 'works', 'lex', 'vet', 'dev', 'inspect', 'perito', 'compliance'));

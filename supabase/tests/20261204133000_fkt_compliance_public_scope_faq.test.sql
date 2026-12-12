-- Public Compliance FAQ must describe scope only and must not activate the module.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(5);

SELECT is(
  (SELECT count(*)::integer FROM public.fkt_support_faq
   WHERE module = 'compliance' AND is_published = true),
  5,
  'five public Compliance FAQ entries are available'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'compliance' AND is_published = true
      AND (question ILIKE '%como crio%' OR question ILIKE '%como registo%' OR question ILIKE '%como configuro%')
  ),
  'public Compliance FAQ contain no operational instructions'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'compliance'
      AND question = 'O FKT Compliance garante que uma organização cumpre o RGPD?'
      AND answer ILIKE 'Não.%'
      AND is_published = true
  ),
  'public FAQ explicitly rejects a compliance guarantee'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.fkt_support_faq
    WHERE module = 'compliance'
      AND question = 'O FKT Compliance já está disponível?'
      AND answer ILIKE '%não está actualmente disponível%'
      AND is_published = true
  ),
  'public FAQ accurately states that the module is unavailable'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM public.workspace_modules
    WHERE module_slug = 'compliance' AND is_active = true
  ),
  'publishing support FAQ does not activate Compliance'
);

SELECT * FROM finish();
ROLLBACK;

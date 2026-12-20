-- Verify that the public Core FAQ communicates the permanent free offer
-- without disclosing internal administrative reactivation mechanisms.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(2);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM public.fkt_support_faq
    WHERE module = 'core'
      AND question = 'Durante quanto tempo posso utilizar o FKT Core gratuitamente?'
      AND is_published
      AND answer ILIKE '%FKT Core é gratuito%'
      AND answer ILIKE '%Não existe um prazo de utilização anunciado%'
      AND answer NOT ILIKE '%12 meses%'
      AND answer NOT ILIKE '%Administrador Global%'
      AND answer NOT ILIKE '%reativação%'
      AND answer NOT ILIKE '%reactivação%'
  ),
  'Public Core FAQ states the free offer without an advertised time limit or internal reactivation details'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM public.fkt_support_faq
    WHERE module = 'core'
      AND question = 'Durante quanto tempo posso utilizar o FKT Core gratuitamente?'
      AND reviewed_at IS NOT NULL
  ),
  'Existing review timestamp remains present'
);

SELECT * FROM finish();
ROLLBACK;

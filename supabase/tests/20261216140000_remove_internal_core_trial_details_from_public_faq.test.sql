-- Ensure internal Core trial details are not disclosed in the public FAQ.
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
      AND answer ILIKE '%Termos e Condições%'
      AND answer NOT ILIKE '%12 meses%'
      AND answer NOT ILIKE '%Administrador Global%'
      AND answer NOT ILIKE '%prorrogação%'
      AND answer NOT ILIKE '%módulo operacional%'
  ),
  'Public Core FAQ refers to the Terms without exposing internal trial or admin rules'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM public.fkt_support_faq
    WHERE module = 'core'
      AND question = 'Durante quanto tempo posso utilizar o FKT Core gratuitamente?'
      AND is_published
      AND reviewed_at IS NULL
  ),
  'Changed public FAQ is not marked as reviewed before functional validation'
);

SELECT * FROM finish();
ROLLBACK;

-- Verify the public Core FAQ states the approved initial free period and is reviewed.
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
      AND answer ILIKE '%período inicial de 12 meses%'
      AND answer ILIKE '%continuidade depende das condições aplicáveis%'
      AND answer ILIKE '%extensão autorizada pelo Administrador Global%'
      AND answer NOT ILIKE '%módulo operacional%'
  ),
  'Public Core FAQ states the approved initial free period and continuity rule'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM public.fkt_support_faq
    WHERE module = 'core'
      AND question = 'Durante quanto tempo posso utilizar o FKT Core gratuitamente?'
      AND is_published
      AND reviewed_at IS NOT NULL
  ),
  'Changed public FAQ is marked as reviewed'
);

SELECT * FROM finish();
ROLLBACK;

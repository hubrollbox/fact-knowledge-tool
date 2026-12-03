-- FKT Dev support retirement: preserve history, remove public publication.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(3);

SELECT is(
  (SELECT count(*)::integer FROM public.fkt_support_faq WHERE module = 'dev' AND is_published),
  0,
  'Não existem FAQ Dev publicadas depois da migração de retirada'
);

SELECT ok(
  position('dev' in pg_get_constraintdef(oid)) > 0,
  'A constraint de FAQ continua a aceitar o slug Dev para preservar registos históricos'
) FROM pg_constraint
WHERE conrelid = 'public.fkt_support_faq'::regclass
  AND conname = 'fkt_support_faq_module_check';

SELECT ok(
  position('dev' in pg_get_constraintdef(oid)) > 0,
  'A constraint de pedidos continua a aceitar o slug Dev para preservar tickets históricos'
) FROM pg_constraint
WHERE conrelid = 'public.fkt_support_tickets'::regclass
  AND conname = 'fkt_support_tickets_module_check';

SELECT * FROM finish();
ROLLBACK;

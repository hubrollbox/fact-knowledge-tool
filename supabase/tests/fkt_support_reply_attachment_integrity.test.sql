-- FKT support reply reopening and attachment path ownership.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(3);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.fkt_support_messages'::regclass
      AND tgname = 'fkt_support_reopen_on_requester_reply'
      AND NOT tgisinternal
  ),
  'A resposta ao pedido tem trigger para reabrir pedidos resolvidos'
);

SELECT ok(
  position('created_by' in pg_get_functiondef('private.fkt_support_reopen_resolved_ticket()'::regprocedure)) > 0
  AND position('resolved' in pg_get_functiondef('private.fkt_support_reopen_resolved_ticket()'::regprocedure)) > 0,
  'A função só reabre pedidos resolvidos quando responde o respectivo autor'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_policy
    WHERE polrelid = 'storage.objects'::regclass
      AND polname = 'fkt_support_files_insert'
      AND position('fkt_support_tickets' in pg_get_expr(polwithcheck, polrelid)) > 0
      AND position('created_by' in pg_get_expr(polwithcheck, polrelid)) > 0
  ),
  'A política de upload valida o pedido existente e a sua titularidade'
);

SELECT * FROM finish();
ROLLBACK;

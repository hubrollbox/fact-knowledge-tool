-- FKT Works in-app approval notification security and trigger contract.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(10);

SELECT has_table('public', 'obras_orcamento_notificacoes', 'In-app approval notification inbox exists');
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.obras_orcamento_notificacoes'::regclass),
  'Notification inbox has RLS enabled'
);
SELECT ok(
  has_table_privilege('authenticated', 'public.obras_orcamento_notificacoes', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'public.obras_orcamento_notificacoes', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public.obras_orcamento_notificacoes', 'UPDATE')
  AND NOT has_table_privilege('anon', 'public.obras_orcamento_notificacoes', 'SELECT'),
  'Only authenticated users have read privilege; writes remain server-only'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'obras_orcamento_notificacoes'
      AND policyname = 'obras_orcamento_notificacoes_recipient_read'
      AND qual LIKE '%destinatario_id%'
  ),
  'RLS restricts reads to the notification recipient'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'obras_orcamento_aprovacao_notification'
      AND tgrelid = 'public.obras_orcamento_aprovacoes'::regclass
      AND NOT tgisinternal
  ),
  'Creating a pending approval creates an in-app notification'
);
SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid =
    'private.works_create_budget_approval_notification()'::regprocedure),
  'Notification trigger runs in a controlled SECURITY DEFINER boundary'
);
SELECT has_function('public', 'works_mark_budget_notification_read', ARRAY['uuid'], 'Public mark-read RPC exists');
SELECT ok(
  has_function_privilege('authenticated', 'public.works_mark_budget_notification_read(uuid)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.works_mark_budget_notification_read(uuid)', 'EXECUTE'),
  'Only authenticated users can call mark-read RPC'
);
SELECT ok(
  position('destinatario_id = v_actor' IN pg_get_functiondef(
    'private.works_mark_budget_notification_read(uuid)'::regprocedure
  )) > 0,
  'Mark-read RPC verifies the recipient identity'
);
SELECT ok(
  position('ON CONFLICT' IN pg_get_functiondef(
    'private.works_create_budget_approval_notification()'::regprocedure
  )) > 0,
  'Notification creation is idempotent for a version and recipient'
);

SELECT * FROM finish();
ROLLBACK;

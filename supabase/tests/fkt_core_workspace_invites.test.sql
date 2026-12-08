CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(8);

SELECT ok(
  to_regclass('public.workspace_invites') IS NOT NULL,
  'A tabela de convites Core existe'
);

SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.workspace_invites'::regclass),
  'RLS está activa na tabela de convites'
);

SELECT ok(
  NOT has_table_privilege('authenticated', 'public.workspace_invites', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'public.workspace_invites', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public.workspace_invites', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public.workspace_invites', 'DELETE')
  AND NOT has_table_privilege('anon', 'public.workspace_invites', 'SELECT'),
  'Clientes anon/authenticated não acedem directamente aos convites'
);

SELECT ok(
  has_table_privilege('service_role', 'public.workspace_invites', 'SELECT')
  AND has_table_privilege('service_role', 'public.workspace_invites', 'INSERT')
  AND has_table_privilege('service_role', 'public.workspace_invites', 'UPDATE'),
  'A gestão dos convites está reservada ao servidor'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public'
      AND indexname = 'workspace_invites_one_open_email_idx'
      AND indexdef LIKE '%WHERE ((status = ''pending_delivery''::text) OR (status = ''pending''::text))%'
  ),
  'Só pode existir um convite pendente por email e workspace'
);

SELECT ok(
  has_function_privilege(
    'service_role',
    'public.accept_core_workspace_invite(text,uuid,text)',
    'EXECUTE'
  ),
  'A função transaccional de aceitação está disponível ao servidor'
);

SELECT ok(
  NOT has_function_privilege(
    'authenticated',
    'public.accept_core_workspace_invite(text,uuid,text)',
    'EXECUTE'
  )
  AND NOT has_function_privilege(
    'anon',
    'public.accept_core_workspace_invite(text,uuid,text)',
    'EXECUTE'
  ),
  'A função de aceitação não pode ser chamada directamente por clientes'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.workspace_invites'::regclass
      AND conname = 'workspace_invites_pending_token'
  ),
  'Um convite pendente exige hash de token'
);

SELECT * FROM finish();
ROLLBACK;

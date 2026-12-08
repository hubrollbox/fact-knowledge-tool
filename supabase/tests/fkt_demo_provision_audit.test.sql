-- FKT Demo provisioning audit: privilege and RLS contract.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(5);

SELECT ok(
  to_regclass('public.fkt_demo_provision_audit') IS NOT NULL,
  'A tabela de auditoria do provisionamento Demo existe'
);

SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.fkt_demo_provision_audit'::regclass),
  'RLS está activa na auditoria Demo'
);

SELECT ok(
  has_table_privilege('authenticated', 'public.fkt_demo_provision_audit', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'public.fkt_demo_provision_audit', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public.fkt_demo_provision_audit', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public.fkt_demo_provision_audit', 'DELETE')
  AND NOT has_table_privilege('anon', 'public.fkt_demo_provision_audit', 'SELECT'),
  'Authenticated só tem SELECT e anon não tem acesso'
);

SELECT ok(
  has_table_privilege('service_role', 'public.fkt_demo_provision_audit', 'INSERT')
  AND NOT has_table_privilege('service_role', 'public.fkt_demo_provision_audit', 'UPDATE')
  AND NOT has_table_privilege('service_role', 'public.fkt_demo_provision_audit', 'DELETE')
  AND NOT has_table_privilege('service_role', 'public.fkt_demo_provision_audit', 'TRUNCATE'),
  'A service_role só pode inserir eventos, sem alterar ou apagar histórico'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'fkt_demo_provision_audit'
      AND cmd = 'SELECT'
      AND roles @> ARRAY['authenticated']::name[]
      AND qual LIKE '%is_fkt_global_admin%'
  ),
  'A leitura do histórico exige a policy de Administrador Global'
);

SELECT * FROM finish();
ROLLBACK;

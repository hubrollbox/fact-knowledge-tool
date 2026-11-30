-- FKT Works VAT rate immutable audit and history guards.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;
BEGIN;
SELECT plan(10);

SELECT ok(
  to_regclass('public.obras_taxas_iva_audit') IS NOT NULL,
  'A tabela de auditoria das taxas IVA existe'
);

SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.obras_taxas_iva_audit'::regclass),
  'RLS está activa no histórico de taxas IVA'
);

SELECT ok(
  has_table_privilege('authenticated', 'public.obras_taxas_iva_audit', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'public.obras_taxas_iva_audit', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public.obras_taxas_iva_audit', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public.obras_taxas_iva_audit', 'DELETE')
  AND NOT has_table_privilege('anon', 'public.obras_taxas_iva_audit', 'SELECT'),
  'O histórico é apenas de leitura para authenticated e inacessível a anon'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'obras_taxas_iva_audit'
      AND cmd = 'SELECT'
      AND qual LIKE '%is_fkt_global_admin%'
  ),
  'Só o Administrador Global pode consultar o histórico'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.obras_taxas_iva'::regclass
      AND tgname = 'obras_taxas_iva_audit_changes'
      AND NOT tgisinternal
  ),
  'Inserções e alterações de estado disparam auditoria'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.obras_taxas_iva'::regclass
      AND tgname = 'obras_taxas_iva_guard_history'
      AND NOT tgisinternal
  ),
  'Alterações aos dados fiscais e eliminações são bloqueadas'
);

SELECT ok(
  (SELECT prosecdef AND proconfig @> ARRAY['search_path=""']
   FROM pg_proc WHERE oid = 'private.guard_obras_taxas_iva_history()'::regprocedure)
  AND
  (SELECT prosecdef AND proconfig @> ARRAY['search_path=""']
   FROM pg_proc WHERE oid = 'private.audit_obras_taxas_iva_change()'::regprocedure),
  'As funções de trigger são SECURITY DEFINER com search_path vazio'
);

SELECT ok(
  NOT has_function_privilege('authenticated', 'private.guard_obras_taxas_iva_history()', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'private.audit_obras_taxas_iva_change()', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'private.guard_obras_taxas_iva_history()', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'private.audit_obras_taxas_iva_change()', 'EXECUTE'),
  'As funções internas de trigger não são executáveis directamente por clientes'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.obras_taxas_iva_audit'::regclass
      AND conname = 'obras_taxas_iva_audit_taxa_id_fkey'
      AND confdeltype = 'r'
  ),
  'A auditoria impede a eliminação de taxas referenciadas'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.obras_taxas_iva_audit'::regclass
      AND conname = 'obras_taxas_iva_audit_payload_check'
  ),
  'Cada evento exige snapshots coerentes com a operação'
);

SELECT * FROM finish();
ROLLBACK;

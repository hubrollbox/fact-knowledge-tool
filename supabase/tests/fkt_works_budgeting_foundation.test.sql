-- FKT Works budgeting schema foundation.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(53);

SELECT has_table('public','obras_taxas_iva','VAT configuration table exists');
SELECT has_table('public','obras_perfis_profissionais','Per-work professional profiles exist');
SELECT has_table('public','obras_orcamento_aprovadores','Designated approver per work exists');
SELECT has_table('public','obras_orcamentos','Budget headers exist');
SELECT has_table('public','obras_orcamento_versoes','Budget versions exist');
SELECT has_table('public','obras_orcamento_linhas','Budget lines exist');
SELECT has_table('public','obras_orcamento_custos','Internal cost breakdown exists');
SELECT has_table('public','obras_orcamento_aprovacoes','Approval records exist');
SELECT has_table('public','obras_orcamento_eventos','Append-only event table exists');

SELECT ok((SELECT bool_and(relrowsecurity) FROM pg_class WHERE oid IN (
 'public.obras_taxas_iva'::regclass,'public.obras_perfis_profissionais'::regclass,
 'public.obras_orcamento_aprovadores'::regclass,
 'public.obras_orcamentos'::regclass,'public.obras_orcamento_versoes'::regclass,
 'public.obras_orcamento_linhas'::regclass,'public.obras_orcamento_custos'::regclass,
 'public.obras_orcamento_aprovacoes'::regclass,'public.obras_orcamento_eventos'::regclass
)), 'RLS is enabled on all budgeting tables');

SELECT ok(NOT has_table_privilege('anon','public.obras_orcamentos','SELECT')
 AND NOT has_table_privilege('anon','public.obras_orcamento_linhas','SELECT'),
 'anon cannot read budget data');
SELECT ok(NOT has_table_privilege('authenticated','public.obras_orcamentos','INSERT')
 AND NOT has_table_privilege('authenticated','public.obras_orcamento_versoes','UPDATE')
 AND NOT has_table_privilege('authenticated','public.obras_orcamento_eventos','INSERT'),
 'Direct writes are withheld until transactional RPCs exist');
SELECT ok(has_table_privilege('authenticated','public.obras_taxas_iva','SELECT'),
 'Authenticated users can read configured VAT rates');
SELECT ok(has_table_privilege('authenticated','public.obras_taxas_iva','INSERT')
 AND EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='obras_taxas_iva'
   AND policyname IN ('obras_taxas_iva_global_admin_insert','obras_taxas_iva_global_admin_update','obras_taxas_iva_global_admin_delete')
   AND cmd IN ('INSERT','UPDATE','DELETE')),
 'VAT writes are granted but constrained to global admins by RLS');

SELECT ok(EXISTS (SELECT 1 FROM pg_constraint WHERE conname='obras_orcamento_aprovacoes_designated_approver_fkey'),
 'A recorded approver must be the designated approver for that work');
SELECT ok(EXISTS (SELECT 1 FROM pg_constraint WHERE conname='obras_orcamento_aprovacoes_decision_shape_check'),
 'Approval decisions require actor and timestamp');
SELECT ok(
  NOT has_table_privilege('authenticated','public.obras_orcamento_aprovadores','INSERT')
  AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public'
    AND tablename='obras_orcamento_aprovadores' AND policyname <> 'fkt_account_approval_gate' AND permissive='PERMISSIVE' AND cmd IN ('INSERT','ALL')),
  'Approver assignment creation is restricted to the owner-authorized RPC');
SELECT ok(
  NOT has_table_privilege('authenticated','public.obras_orcamento_aprovadores','UPDATE')
  AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public'
    AND tablename='obras_orcamento_aprovadores' AND policyname <> 'fkt_account_approval_gate' AND permissive='PERMISSIVE' AND cmd IN ('UPDATE','ALL')),
  'Workspace editors cannot update approver assignments directly');
SELECT ok(
  EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public'
    AND tablename='obras_perfis_profissionais' AND policyname='obras_perfis_profissionais_insert'
    AND with_check LIKE '%obras_can_manage_professional_profiles%')
  AND EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public'
    AND tablename='obras_perfis_profissionais' AND policyname='obras_perfis_profissionais_update'
    AND qual LIKE '%obras_can_manage_professional_profiles%'
    AND with_check LIKE '%obras_can_manage_professional_profiles%'),
  'Professional profile creation and maintenance have separate workspace policies');
SELECT ok(
  NOT has_table_privilege('authenticated','public.obras_orcamento_aprovadores','DELETE')
  AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public'
    AND tablename='obras_orcamento_aprovadores' AND policyname <> 'fkt_account_approval_gate' AND permissive='PERMISSIVE' AND cmd IN ('DELETE','ALL'))
  AND EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public'
    AND tablename='obras_perfis_profissionais' AND policyname='obras_perfis_profissionais_delete'),
  'Approver removal uses the owner-authorized RPC while professional profile deletion keeps its own policy');

SELECT ok(EXISTS (SELECT 1 FROM pg_constraint WHERE conname='obras_orcamentos_obra_fkey'),
 'Budget is constrained to its work and workspace');
SELECT ok(EXISTS (SELECT 1 FROM pg_constraint WHERE conname='obras_orcamento_versoes_orcamento_fkey'),
 'Version is constrained to its parent budget and workspace');
SELECT ok(EXISTS (SELECT 1 FROM pg_constraint WHERE conname='obras_orcamento_versoes_previous_fkey'
 AND pg_get_constraintdef(oid) LIKE '%orcamento_id%'),
 'Previous version must belong to the same budget');
SELECT ok(EXISTS (SELECT 1 FROM pg_constraint WHERE conname='obras_orcamentos_current_version_fkey'
 AND pg_get_constraintdef(oid) LIKE '%orcamento_id%'),
 'Current version must belong to the same budget');
SELECT ok(EXISTS (SELECT 1 FROM pg_constraint WHERE conname='obras_orcamentos_approved_version_fkey'
 AND pg_get_constraintdef(oid) LIKE '%orcamento_id%'),
 'Approved version must belong to the same budget');
SELECT ok(EXISTS (SELECT 1 FROM pg_constraint WHERE conname='obras_orcamento_linhas_versao_fkey'),
 'Line is constrained to its version and workspace');
SELECT ok(EXISTS (SELECT 1 FROM pg_constraint WHERE conname='obras_orcamento_custos_linha_fkey'),
 'Internal cost is constrained to its budget line');
SELECT ok(EXISTS (SELECT 1 FROM pg_constraint WHERE conname='obras_orcamento_aprovacoes_version_fkey'
 AND pg_get_constraintdef(oid) LIKE '%orcamento_id%'),
 'Approval is constrained to a version of the same budget');
SELECT ok(EXISTS (SELECT 1 FROM pg_constraint WHERE conname='obras_orcamento_eventos_version_fkey'
 AND pg_get_constraintdef(oid) LIKE '%orcamento_id%'),
 'Audit event is constrained to a version of the same budget');

SELECT ok(EXISTS (SELECT 1 FROM pg_constraint WHERE conname='obras_orcamento_linhas_shape_check'),
 'Quantity and global-lump-sum lines have distinct required fields');
SELECT ok(
  pg_get_constraintdef((
    SELECT oid FROM pg_constraint
    WHERE conname='obras_orcamento_linhas_shape_check'
  )) LIKE '%quantidade IS NOT NULL%'
  AND pg_get_constraintdef((
    SELECT oid FROM pg_constraint
    WHERE conname='obras_orcamento_linhas_shape_check'
  )) LIKE '%preco_unitario IS NOT NULL%'
  AND pg_get_constraintdef((
    SELECT oid FROM pg_constraint
    WHERE conname='obras_orcamento_linhas_shape_check'
  )) LIKE '%valor_global IS NOT NULL%',
  'Line shape explicitly rejects null required amounts');
SELECT ok(
  pg_get_constraintdef((
    SELECT oid FROM pg_constraint
    WHERE conname='obras_orcamento_linhas_discount_check'
  )) LIKE '%desconto_tipo IS NOT NULL%'
  AND pg_get_constraintdef((
    SELECT oid FROM pg_constraint
    WHERE conname='obras_orcamento_linhas_discount_check'
  )) LIKE '%desconto_valor IS NOT NULL%',
  'Discount type and amount must be supplied together');
SELECT ok(
  pg_get_constraintdef((
    SELECT oid FROM pg_constraint
    WHERE conname='obras_orcamento_linhas_discount_check'
  )) LIKE '%desconto_valor <=%',
  'Percentage discount cannot exceed 100');
SELECT ok(
  pg_get_constraintdef((
    SELECT oid FROM pg_constraint
    WHERE conname='obras_orcamento_linhas_discount_check'
  )) LIKE '%desconto_valor >=%',
  'Discount amount cannot be negative');
SELECT ok(
  pg_get_constraintdef((
    SELECT oid FROM pg_constraint
    WHERE conname='obras_orcamento_linhas_shape_check'
  )) LIKE '%length%' AND pg_get_constraintdef((
    SELECT oid FROM pg_constraint
    WHERE conname='obras_orcamento_linhas_shape_check'
  )) LIKE '%unidade%',
  'Quantity line requires a non-empty unit');
SELECT ok(EXISTS (SELECT 1 FROM pg_constraint WHERE conname='obras_orcamento_versoes_moeda_check'),
 'Budget currency is restricted to EUR');
SELECT ok(EXISTS (SELECT 1 FROM pg_constraint WHERE conname='obras_perfis_profissionais_unique'),
 'A user has at most one professional profile per work');
SELECT ok(EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='obras_orcamento_custos'
 AND policyname='obras_orcamento_custos_read'),
 'Internal cost reads have a dedicated policy');
SELECT ok(
 EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='obras_taxas_iva'
   AND policyname='obras_taxas_iva_global_admin_insert' AND cmd='INSERT')
 AND EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='obras_taxas_iva'
   AND policyname='obras_taxas_iva_global_admin_update' AND cmd='UPDATE')
 AND EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='obras_taxas_iva'
   AND policyname='obras_taxas_iva_global_admin_delete' AND cmd='DELETE'),
 'Only global admins can manage VAT definitions');


-- Transactional RPC surface and server-side exact-decimal calculation.
SELECT ok(has_function_privilege(
  'authenticated',
  'public.works_create_budget(uuid,uuid,text,text,text,text,uuid,jsonb)',
  'EXECUTE'
), 'Authenticated users can invoke the budget creation wrapper');
SELECT ok(NOT has_function_privilege(
  'anon',
  'public.works_create_budget(uuid,uuid,text,text,text,text,uuid,jsonb)',
  'EXECUTE'
), 'Anonymous users cannot invoke budget creation');
SELECT ok(has_function_privilege(
  'authenticated',
  'private.works_create_budget(uuid,uuid,text,text,text,text,uuid,jsonb)',
  'EXECUTE'
), 'The private transactional implementation is executable by authenticated callers');
SELECT ok(NOT has_function_privilege(
  'authenticated',
  'private.works_calculate_budget_line(text,numeric,text,numeric,numeric,text,numeric,text,numeric)',
  'EXECUTE'
), 'The internal calculation helper is not directly executable by authenticated callers');

SELECT is((
  SELECT base_tributavel FROM private.works_calculate_budget_line(
    'quantidade', 2, 'un', 50, NULL, NULL, NULL, 'sem_iva', 23
  )
), 100.00::numeric, 'VAT-exclusive line preserves taxable base');
SELECT is((
  SELECT valor_iva FROM private.works_calculate_budget_line(
    'quantidade', 2, 'un', 50, NULL, NULL, NULL, 'sem_iva', 23
  )
), 23.00::numeric, 'VAT-exclusive line calculates VAT');
SELECT is((
  SELECT total_com_iva FROM private.works_calculate_budget_line(
    'quantidade', 2, 'un', 50, NULL, NULL, NULL, 'sem_iva', 23
  )
), 123.00::numeric, 'VAT-exclusive line calculates gross total');
SELECT is((
  SELECT base_tributavel FROM private.works_calculate_budget_line(
    'quantidade', 1, 'un', 123, NULL, NULL, NULL, 'com_iva', 23
  )
), 100.00::numeric, 'VAT-inclusive line extracts taxable base');
SELECT is((
  SELECT total_com_iva FROM private.works_calculate_budget_line(
    'quantidade', 1, 'un', 123, NULL, NULL, NULL, 'com_iva', 23
  )
), 123.00::numeric, 'VAT-inclusive line preserves entered gross total');
SELECT is((
  SELECT base_tributavel FROM private.works_calculate_budget_line(
    'quantidade', 1, 'un', 100, NULL, 'percentagem', 10, 'sem_iva', 23
  )
), 90.00::numeric, 'Percentage discount is applied before VAT');
SELECT is((
  SELECT total_com_iva FROM private.works_calculate_budget_line(
    'quantidade', 1, 'un', 100, NULL, 'valor', 5, 'sem_iva', 23
  )
), 116.85::numeric, 'Fixed discount is applied before VAT');
SELECT is((
  SELECT total_com_iva FROM private.works_calculate_budget_line(
    'verba_global', NULL, NULL, NULL, 100, NULL, NULL, 'sem_iva', 23
  )
), 123.00::numeric, 'Global lump-sum line calculates correctly');
SELECT is((
  SELECT valor_desconto FROM private.works_calculate_budget_line(
    'quantidade', 1, 'un', 0.05, NULL, 'percentagem', 10, 'sem_iva', 23
  )
), 0.01::numeric, 'Half-up rounding is applied at the line discount');
SELECT is((
  SELECT total_com_iva FROM private.works_calculate_budget_line(
    'quantidade', 1, 'un', 0.05, NULL, 'percentagem', 10, 'sem_iva', 23
  )
), 0.05::numeric, 'Line total is the sum of rounded taxable base and VAT');

SELECT * FROM finish();
ROLLBACK;

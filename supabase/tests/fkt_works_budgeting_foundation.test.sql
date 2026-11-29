-- FKT Works budgeting schema foundation.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(22);

SELECT has_table('public','obras_taxas_iva','VAT configuration table exists');
SELECT has_table('public','obras_perfis_profissionais','Per-work professional profiles exist');
SELECT has_table('public','obras_orcamentos','Budget headers exist');
SELECT has_table('public','obras_orcamento_versoes','Budget versions exist');
SELECT has_table('public','obras_orcamento_linhas','Budget lines exist');
SELECT has_table('public','obras_orcamento_custos','Internal cost breakdown exists');
SELECT has_table('public','obras_orcamento_aprovacoes','Approval records exist');
SELECT has_table('public','obras_orcamento_eventos','Append-only event table exists');

SELECT ok((SELECT bool_and(relrowsecurity) FROM pg_class WHERE oid IN (
 'public.obras_taxas_iva'::regclass,'public.obras_perfis_profissionais'::regclass,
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
SELECT ok(NOT has_table_privilege('authenticated','public.obras_taxas_iva','INSERT'),
 'Authenticated users cannot directly manage VAT rates');

SELECT ok(EXISTS (SELECT 1 FROM pg_constraint WHERE conname='obras_orcamentos_obra_fkey'),
 'Budget is constrained to its work and workspace');
SELECT ok(EXISTS (SELECT 1 FROM pg_constraint WHERE conname='obras_orcamento_versoes_orcamento_fkey'),
 'Version is constrained to its parent budget and workspace');
SELECT ok(EXISTS (SELECT 1 FROM pg_constraint WHERE conname='obras_orcamento_linhas_versao_fkey'),
 'Line is constrained to its version and workspace');
SELECT ok(EXISTS (SELECT 1 FROM pg_constraint WHERE conname='obras_orcamento_custos_linha_fkey'),
 'Internal cost is constrained to its budget line');
SELECT ok(EXISTS (SELECT 1 FROM pg_constraint WHERE conname='obras_orcamento_aprovacoes_version_fkey'),
 'Approval is constrained to its budget version');
SELECT ok(EXISTS (SELECT 1 FROM pg_constraint WHERE conname='obras_orcamento_eventos_version_fkey'),
 'Audit event is constrained to its budget version');

SELECT ok(EXISTS (SELECT 1 FROM pg_constraint WHERE conname='obras_orcamento_linhas_shape_check'),
 'Quantity and global-lump-sum lines have distinct required fields');
SELECT ok(EXISTS (SELECT 1 FROM pg_constraint WHERE conname='obras_orcamento_versoes_moeda_check'),
 'Budget currency is restricted to EUR');
SELECT ok(EXISTS (SELECT 1 FROM pg_constraint WHERE conname='obras_perfis_profissionais_unique'),
 'A user has at most one professional profile per work');
SELECT ok(EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='obras_orcamento_custos'
 AND policyname='obras_orcamento_custos_read'),
 'Internal cost reads have a dedicated policy');
SELECT ok(EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='obras_taxas_iva'
 AND policyname='obras_taxas_iva_global_admin_write'),
 'Only global admins can manage VAT definitions');

SELECT * FROM finish();
ROLLBACK;

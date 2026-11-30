-- FKT Works budget import provenance contract.
-- Run with: supabase test db --local
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(12);

SELECT has_table('public', 'obras_orcamento_importacoes',
  'Budget import provenance table exists');
SELECT has_column('public', 'obras_orcamento_importacoes', 'documento_versao_id',
  'Import record links to the archived source document version');
SELECT has_column('public', 'obras_orcamento_importacoes', 'dados_extraidos',
  'Extracted data is retained for preview');
SELECT has_column('public', 'obras_orcamento_importacoes', 'relatorio_validacao',
  'Validation warnings and row errors are retained');
SELECT has_column('public', 'obras_orcamento_importacoes', 'imported_by',
  'Importing user is recorded');
SELECT has_column('public', 'obras_orcamento_importacoes', 'imported_at',
  'Import timestamp is recorded');
SELECT has_column('public', 'obras_orcamento_importacoes', 'orcamento_versao_id',
  'Confirmed budget version can be linked');

SELECT ok((SELECT relrowsecurity FROM pg_class
  WHERE oid = 'public.obras_orcamento_importacoes'::regclass),
  'RLS is enabled on import provenance');
SELECT ok(has_table_privilege('authenticated',
  'public.obras_orcamento_importacoes', 'SELECT')
  AND has_table_privilege('authenticated',
  'public.obras_orcamento_importacoes', 'INSERT'),
  'Authenticated workspace members can read and register imports subject to RLS');
SELECT ok(NOT has_table_privilege('anon',
  'public.obras_orcamento_importacoes', 'SELECT')
  AND NOT has_table_privilege('anon',
  'public.obras_orcamento_importacoes', 'INSERT'),
  'Anonymous users cannot access import provenance');
SELECT ok(NOT has_table_privilege('authenticated',
  'public.obras_orcamento_importacoes', 'UPDATE')
  AND NOT has_table_privilege('authenticated',
  'public.obras_orcamento_importacoes', 'DELETE'),
  'Import state and confirmation cannot be changed directly by clients');
SELECT ok(EXISTS (
  SELECT 1 FROM pg_constraint
  WHERE conrelid = 'public.obras_orcamento_importacoes'::regclass
    AND conname = 'obras_orcamento_importacoes_confirmacao_check'
), 'A confirmed import must reference a budget and version with confirmation timestamp');

SELECT * FROM finish();
ROLLBACK;

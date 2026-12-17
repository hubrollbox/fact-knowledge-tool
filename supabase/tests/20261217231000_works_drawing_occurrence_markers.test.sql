-- Issue #37: structural guarantees for revision-bound occurrence markers.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(7);

SELECT has_table(
  'public', 'obras_planta_marcacoes',
  'The Works drawing marker table exists.'
);

SELECT has_column(
  'public', 'obras_planta_marcacoes', 'documento_versao_id',
  'Each marker identifies the exact drawing revision.'
);

SELECT has_column(
  'public', 'obras_planta_marcacoes', 'ocorrencia_id',
  'Each marker opens a specific occurrence.'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.obras_planta_marcacoes'::regclass
      AND contype = 'f'
      AND conname = 'obras_planta_marcacoes_versao_fkey'
  ),
  'A marker cannot reference a drawing revision from another work or workspace.'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.obras_planta_marcacoes'::regclass
      AND contype = 'f'
      AND conname = 'obras_planta_marcacoes_ocorrencia_fkey'
  ),
  'A marker cannot reference an occurrence from another work or workspace.'
);

SELECT ok(
  (SELECT relrowsecurity FROM pg_class
   WHERE oid = 'public.obras_planta_marcacoes'::regclass),
  'Drawing markers enforce row-level security.'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'obras_planta_marcacoes'
      AND policyname = 'obras_planta_marcacoes_select'
      AND qual LIKE '%workspace_can_read%'
      AND qual LIKE '%workspace_module_is_active%'
  )
  AND EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'obras_planta_marcacoes'
      AND policyname = 'obras_planta_marcacoes_insert'
      AND with_check LIKE '%workspace_can_write%'
      AND with_check LIKE '%workspace_module_is_active%'
  ),
  'Read and write policies enforce workspace membership and Works activation.'
);

SELECT * FROM finish();
ROLLBACK;

-- Verify the supported Core and Perito slugs without enabling Compliance.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(5);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.workspaces'::regclass
      AND conname='workspaces_modulo_check'
      AND pg_get_constraintdef(oid) ILIKE '%core%'
  ),
  'workspaces accepts the Core slug'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.workspaces'::regclass
      AND conname='workspaces_modulo_check'
      AND pg_get_constraintdef(oid) ILIKE '%perito%'
  ),
  'workspaces accepts the Perito slug'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.workspace_modules'::regclass
      AND conname='workspace_modules_slug_check'
      AND pg_get_constraintdef(oid) ILIKE '%core%'
  ),
  'workspace_modules accepts the Core slug'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.workspace_modules'::regclass
      AND conname='workspace_modules_slug_check'
      AND pg_get_constraintdef(oid) ILIKE '%perito%'
  ),
  'workspace_modules accepts the Perito slug'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid IN ('public.workspaces'::regclass, 'public.workspace_modules'::regclass)
      AND conname IN ('workspaces_modulo_check', 'workspace_modules_slug_check')
      AND pg_get_constraintdef(oid) ILIKE '%compliance%'
  ),
  'The constraint repair does not enable Compliance'
);

SELECT * FROM finish();
ROLLBACK;

-- Align legacy workspace and modular workspace constraints with the supported Core/Perito slugs.
-- This migration deliberately does not enable Compliance or change activation/RLS behaviour.
BEGIN;

ALTER TABLE public.workspaces
  DROP CONSTRAINT IF EXISTS workspaces_modulo_check;

ALTER TABLE public.workspaces
  ADD CONSTRAINT workspaces_modulo_check
  CHECK (modulo IN ('core', 'juridico', 'canil', 'dev', 'obras', 'inspect', 'perito'));

ALTER TABLE public.workspace_modules
  DROP CONSTRAINT IF EXISTS workspace_modules_slug_check;

ALTER TABLE public.workspace_modules
  ADD CONSTRAINT workspace_modules_slug_check
  CHECK (module_slug IN ('core', 'juridico', 'canil', 'dev', 'obras', 'inspect', 'perito'));

COMMIT;

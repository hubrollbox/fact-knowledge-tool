-- Persist the user's initial work experience preference per workspace.
-- This preference is navigation-only and MUST NOT grant or change permissions.
ALTER TABLE public.user_workspace_preferences
  ADD COLUMN IF NOT EXISTS work_mode text NOT NULL DEFAULT 'office';

ALTER TABLE public.user_workspace_preferences
  DROP CONSTRAINT IF EXISTS user_workspace_preferences_work_mode_check;

ALTER TABLE public.user_workspace_preferences
  ADD CONSTRAINT user_workspace_preferences_work_mode_check
  CHECK (work_mode IN ('field', 'office'));

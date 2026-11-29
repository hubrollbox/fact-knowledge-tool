-- Move Countdown ownership from individual users to the active workspace.
-- Legacy rows are mapped only when the user resolves to exactly one workspace.

ALTER TABLE public.countdown_events
  ADD COLUMN workspace_id uuid;

WITH candidates AS (
  SELECT ce.id, candidate.workspace_id
  FROM public.countdown_events ce
  CROSS JOIN LATERAL (
    SELECT w.id AS workspace_id
    FROM public.workspaces w
    WHERE w.user_id = ce.user_id
    UNION
    SELECT wm.workspace_id
    FROM public.workspace_members wm
    WHERE wm.user_id = ce.user_id
  ) candidate
),
unique_candidates AS (
  SELECT id, min(workspace_id::text)::uuid AS workspace_id
  FROM candidates
  GROUP BY id
  HAVING count(*) = 1
)
UPDATE public.countdown_events ce
SET workspace_id = uc.workspace_id
FROM unique_candidates uc
WHERE uc.id = ce.id;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.countdown_events
    WHERE workspace_id IS NULL
  ) THEN
    RAISE EXCEPTION 'Countdown migration stopped: at least one legacy event has no unique workspace mapping.';
  END IF;
END;
$$;

ALTER TABLE public.countdown_events
  ALTER COLUMN workspace_id SET NOT NULL,
  ADD CONSTRAINT countdown_events_workspace_id_fkey
    FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE CASCADE;

CREATE INDEX countdown_events_workspace_target_date_idx
  ON public.countdown_events (workspace_id, target_date);

DROP POLICY IF EXISTS own ON public.countdown_events;

CREATE POLICY countdown_events_select_workspace
  ON public.countdown_events
  FOR SELECT TO authenticated
  USING (private.workspace_can_read(workspace_id));

CREATE POLICY countdown_events_insert_workspace
  ON public.countdown_events
  FOR INSERT TO authenticated
  WITH CHECK (private.workspace_can_write(workspace_id));

CREATE POLICY countdown_events_update_workspace
  ON public.countdown_events
  FOR UPDATE TO authenticated
  USING (private.workspace_can_write(workspace_id))
  WITH CHECK (private.workspace_can_write(workspace_id));

CREATE POLICY countdown_events_delete_workspace
  ON public.countdown_events
  FOR DELETE TO authenticated
  USING (private.workspace_can_write(workspace_id));

REVOKE ALL PRIVILEGES ON TABLE public.countdown_events FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.countdown_events TO authenticated;

ALTER TABLE public.countdown_events DROP COLUMN user_id;

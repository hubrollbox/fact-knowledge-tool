BEGIN;

CREATE TABLE IF NOT EXISTS public.workspace_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  invited_email text NOT NULL,
  role text NOT NULL CHECK (role IN ('editor', 'viewer')),
  invited_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'pending_delivery'
    CHECK (status IN ('pending_delivery', 'pending', 'accepted', 'revoked', 'expired')),
  token_hash text,
  expires_at timestamptz NOT NULL,
  accepted_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT workspace_invites_email_normalized
    CHECK (invited_email = lower(btrim(invited_email))),
  CONSTRAINT workspace_invites_token_hash_format
    CHECK (token_hash IS NULL OR token_hash ~ '^[a-f0-9]{64}$'),
  CONSTRAINT workspace_invites_acceptance_consistent
    CHECK (
      (status = 'accepted' AND accepted_by IS NOT NULL AND accepted_at IS NOT NULL)
      OR (status <> 'accepted' AND accepted_at IS NULL)
    ),
  CONSTRAINT workspace_invites_pending_token
    CHECK (status <> 'pending' OR token_hash IS NOT NULL)
);

CREATE UNIQUE INDEX IF NOT EXISTS workspace_invites_one_open_email_idx
  ON public.workspace_invites (workspace_id, invited_email)
  WHERE status IN ('pending_delivery', 'pending');

CREATE INDEX IF NOT EXISTS workspace_invites_workspace_created_idx
  ON public.workspace_invites (workspace_id, created_at DESC);

ALTER TABLE public.workspace_invites ENABLE ROW LEVEL SECURITY;

-- Invitation records and token hashes are server-managed only. Authenticated
-- clients must use the dedicated Edge Function; no direct table access.
REVOKE ALL ON TABLE public.workspace_invites FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.workspace_invites TO service_role;

COMMENT ON TABLE public.workspace_invites IS
  'Core workspace invitations. Managed only by trusted server-side code; raw invitation tokens are never persisted.';

COMMENT ON COLUMN public.workspace_invites.token_hash IS
  'SHA-256 hash of a single-use random token. NULL while delivery is not configured.';

COMMIT;

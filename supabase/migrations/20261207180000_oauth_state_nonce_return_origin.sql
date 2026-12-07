-- Persist the validated frontend origin with the one-time OAuth state.
-- The callback uses this value only after re-validating it against the code allow-list.
BEGIN;
ALTER TABLE public.oauth_state_nonces
  ADD COLUMN IF NOT EXISTS return_origin text;
COMMIT;

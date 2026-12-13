-- Restrict the legacy public wrapper to server-side use.
-- RLS policies and application RPCs use private.obras_can_write(uuid).
-- Some compatibility tests still inspect the wrapper, so retain it without
-- exposing execution to client roles.
BEGIN;

REVOKE EXECUTE ON FUNCTION public.obras_can_write(uuid)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.obras_can_write(uuid)
  TO service_role;

COMMIT;

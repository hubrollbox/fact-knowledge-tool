-- Remove the obsolete public wrapper entirely.
-- Database policies and application RPCs call private.obras_can_write(uuid).
-- No database dependency on this public wrapper was found; DROP without CASCADE
-- deliberately makes any overlooked dependency fail the migration.
BEGIN;

DROP FUNCTION public.obras_can_write(uuid);

COMMIT;

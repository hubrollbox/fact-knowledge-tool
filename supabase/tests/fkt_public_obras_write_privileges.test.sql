-- The obsolete public Works authorization wrapper must not exist as an RPC.
-- The database workflow replays final Core/module migrations after migration reset,
-- so it also reapplies the removal migration before running this assertion.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(1);

SELECT ok(
  to_regprocedure('public.obras_can_write(uuid)') IS NULL,
  'the obsolete public Works helper is not exposed as an RPC'
);

SELECT * FROM finish();
ROLLBACK();

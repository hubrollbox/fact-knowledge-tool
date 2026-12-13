-- The legacy public Works authorization wrapper remains for internal compatibility,
-- but must not be executable by client roles.
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path TO extensions, public;

BEGIN;
SELECT plan(2);

SELECT ok(
  NOT has_function_privilege('anon', 'public.obras_can_write(uuid)', 'EXECUTE'),
  'anon cannot execute the legacy public Works helper'
);

SELECT ok(
  NOT has_function_privilege('authenticated', 'public.obras_can_write(uuid)', 'EXECUTE'),
  'authenticated cannot execute the legacy public Works helper'
);

SELECT * FROM finish();
ROLLBACK;
